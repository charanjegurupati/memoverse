import { savePhoto, getAllPhotos, updatePhoto, deletePhoto, getPhotoCount } from './db.js';
import { loadLocalSettings, saveLocalSettings, normalizeSettings } from './settings.js';

/**
 * Dual-mode museum storage repository.
 * - Cloud mode (Vercel serverless API + Vercel Blob): shared persistent storage across all visitors
 *   with server-side HttpOnly HMAC-signed admin session cookie.
 * - Local mode (IndexedDB fallback): works out of the box locally with zero cloud credentials.
 */

let detectedMode = null; // 'cloud' | 'local'
let localAdminUnlocked = false;
const LOCAL_PASS_KEY = 'museum-local-admin-pass-v1';

async function fetchJsonWithTimeout(url, options = {}, timeoutMs = 2500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...options,
      credentials: 'same-origin',
      signal: controller.signal,
    });
    return res;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Detect whether the shared Vercel Blob API is available & configured.
 */
export async function detectStorageMode({ force = false } = {}) {
  if (detectedMode && !force) return detectedMode;
  try {
    const res = await fetchJsonWithTimeout('/api/health', {}, 2200);
    if (res.ok) {
      const data = await res.json();
      if (data?.configured === true) {
        detectedMode = 'cloud';
        return detectedMode;
      }
    }
  } catch {
    // No backend available (normal during local `vite dev`)
  }
  detectedMode = 'local';
  return detectedMode;
}

export function getStorageMode() {
  return detectedMode || 'local';
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

// ---------------------------------------------------------------------------
// Admin Authentication
// ---------------------------------------------------------------------------

export async function getAdminSession() {
  const mode = await detectStorageMode();
  if (mode === 'cloud') {
    try {
      const res = await fetchJsonWithTimeout('/api/auth', { method: 'GET' }, 3000);
      if (res.ok) {
        const data = await res.json();
        return { authenticated: Boolean(data.authenticated), mode: 'cloud', hasLocalPass: true };
      }
    } catch {
      return { authenticated: false, mode: 'cloud', hasLocalPass: true };
    }
    return { authenticated: false, mode: 'cloud', hasLocalPass: true };
  }

  return {
    authenticated: localAdminUnlocked,
    mode: 'local',
    hasLocalPass: Boolean(localStorage.getItem(LOCAL_PASS_KEY)),
  };
}

/**
 * Simple deterministic hash for local dev passcode verification (not used for cloud security).
 */
async function hashPasscode(text) {
  const enc = new TextEncoder().encode(String(text));
  const buf = await crypto.subtle.digest('SHA-256', enc);
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function loginAdmin(password) {
  const trimmed = String(password || '').trim();
  if (!trimmed) {
    throw new Error('Please enter an administrator password.');
  }

  const mode = await detectStorageMode();
  if (mode === 'cloud') {
    const res = await fetchJsonWithTimeout('/api/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: trimmed }),
    }, 5000);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || 'Incorrect administrator password.');
    }
    return { authenticated: true, mode: 'cloud' };
  }

  // Local mode: first passcode sets the browser's curator passcode; subsequent logins verify it
  const existingHash = localStorage.getItem(LOCAL_PASS_KEY);
  const enteredHash = await hashPasscode(trimmed);
  if (!existingHash) {
    if (trimmed.length < 4) {
      throw new Error('Choose a local curator passcode of at least 4 characters.');
    }
    localStorage.setItem(LOCAL_PASS_KEY, enteredHash);
    localAdminUnlocked = true;
    return { authenticated: true, mode: 'local', newlyCreated: true };
  }

  if (existingHash !== enteredHash) {
    throw new Error('Incorrect local curator passcode.');
  }

  localAdminUnlocked = true;
  return { authenticated: true, mode: 'local' };
}

export async function logoutAdmin() {
  const mode = await detectStorageMode();
  if (mode === 'cloud') {
    await fetchJsonWithTimeout('/api/auth', { method: 'DELETE' }, 3000).catch(() => {});
  }
  localAdminUnlocked = false;
}

// ---------------------------------------------------------------------------
// Photos CRUD
// ---------------------------------------------------------------------------

export async function listPhotos() {
  const mode = await detectStorageMode();
  if (mode === 'cloud') {
    const res = await fetchJsonWithTimeout('/api/photos', {}, 5000);
    if (!res.ok) throw new Error('Failed to load gallery photographs.');
    const data = await res.json();
    return Array.isArray(data.photos) ? data.photos : [];
  }
  return getAllPhotos();
}

export async function countPhotos() {
  const mode = await detectStorageMode();
  if (mode === 'cloud') {
    const photos = await listPhotos();
    return photos.length;
  }
  return getPhotoCount();
}

export async function addPhotoItem({
  blob,
  name,
  width,
  height,
  caption = '',
  year = '',
  age = '',
  description = '',
  section = 'general',
  collection = 'life',
  order = null,
}) {
  const mode = await detectStorageMode();
  if (mode === 'cloud') {
    const dataUrl = await blobToDataUrl(blob);
    const res = await fetchJsonWithTimeout('/api/photos', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        dataUrl,
        name,
        width,
        height,
        caption,
        year,
        age,
        description,
        section,
        collection,
        order,
      }),
    }, 25000);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Failed to upload photograph.');
    return data.photo;
  }

  return savePhoto({
    blob,
    name,
    width,
    height,
    caption,
    year,
    age,
    description,
    section,
    collection,
    order,
  });
}

export async function updatePhotoItem(id, patch) {
  const mode = await detectStorageMode();
  if (mode === 'cloud') {
    const payload = { id, ...patch };
    if (patch.blob) {
      payload.dataUrl = await blobToDataUrl(patch.blob);
      delete payload.blob;
    }
    const res = await fetchJsonWithTimeout('/api/photos', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }, 25000);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Failed to update photograph.');
    return data.photo;
  }

  return updatePhoto(id, patch);
}

export async function replacePhotoImage(id, { blob, name, width, height }) {
  return updatePhotoItem(id, { blob, name, width, height });
}

export async function removePhotoItem(id) {
  const mode = await detectStorageMode();
  if (mode === 'cloud') {
    const res = await fetchJsonWithTimeout(`/api/photos?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }, 10000);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Failed to remove photograph.');
    return true;
  }

  await deletePhoto(id);
  return true;
}

export async function reorderPhotoItems(orderedIds) {
  const mode = await detectStorageMode();
  if (mode === 'cloud') {
    const res = await fetchJsonWithTimeout('/api/photos', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reorder: orderedIds }),
    }, 10000);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Failed to save new order.');
    return true;
  }

  for (let i = 0; i < orderedIds.length; i++) {
    await updatePhoto(orderedIds[i], { order: i + 1 });
  }
  return true;
}

// ---------------------------------------------------------------------------
// Museum Narrative Settings (final message, friendship room text, etc.)
// ---------------------------------------------------------------------------

export async function loadMuseumSettings() {
  const mode = await detectStorageMode();
  if (mode === 'cloud') {
    try {
      const res = await fetchJsonWithTimeout('/api/settings', {}, 4000);
      if (res.ok) {
        const data = await res.json();
        return normalizeSettings(data.settings);
      }
    } catch {
      // Fallback safely to defaults
    }
    return normalizeSettings();
  }
  return loadLocalSettings();
}

export async function saveMuseumSettings(patch) {
  const mode = await detectStorageMode();
  if (mode === 'cloud') {
    const res = await fetchJsonWithTimeout('/api/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    }, 10000);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Failed to save museum settings.');
    return normalizeSettings(data.settings);
  }
  return saveLocalSettings(patch);
}
