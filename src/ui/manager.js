import { LIFE_SECTIONS, sortPhotosChronologically, getFriendshipPhotos } from '../data/sections.js';
import {
  getAdminSession,
  loginAdmin,
  logoutAdmin,
  listPhotos,
  updatePhotoItem,
  replacePhotoImage,
  removePhotoItem,
  reorderPhotoItems,
  loadMuseumSettings,
  saveMuseumSettings,
  getStorageMode,
} from '../storage/repository.js';
import { handleUpload, processImageFile } from './upload.js';
import { openLightbox } from './lightbox.js';

/**
 * Administrator-gated Photo Manager Console.
 * Supports multi-upload, drag & drop, replace, remove (with confirmation),
 * editing captions/year/age/section/description, reordering, live preview,
 * separate "Our Personal Memories" collection, and editable final messages.
 */

let managerEl = null;
let activeTab = 'life'; // 'life' | 'friendship' | 'messages'
let sectionFilter = 'all';
let allPhotos = [];
let previewUrls = new Map(); // id -> objectUrl (for local Blob records)
let onChangedCallback = null;
let statusMessage = '';
let statusKind = 'info'; // 'info' | 'ok' | 'err'
let isBusy = false;

function escapeHtml(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[c]));
}

function clearPreviewUrls() {
  for (const url of previewUrls.values()) {
    if (url.startsWith('blob:')) URL.revokeObjectURL(url);
  }
  previewUrls.clear();
}

function getPhotoPreviewUrl(photo) {
  if (photo.url) return photo.url;
  const key = String(photo.id);
  if (!previewUrls.has(key) && photo.blob) {
    previewUrls.set(key, URL.createObjectURL(photo.blob));
  }
  return previewUrls.get(key) || '';
}

function setStatus(msg, kind = 'info') {
  statusMessage = msg;
  statusKind = kind;
  const el = managerEl?.querySelector('#mgr-status');
  if (el) {
    el.textContent = msg;
    el.dataset.kind = kind;
    el.style.display = msg ? 'block' : 'none';
  }
}

function ensureContainer() {
  if (managerEl) return managerEl;
  managerEl = document.createElement('div');
  managerEl.id = 'admin-manager';
  managerEl.setAttribute('aria-hidden', 'true');
  document.body.appendChild(managerEl);
  return managerEl;
}

function closeContainer() {
  if (!managerEl) return;
  managerEl.classList.remove('open');
  managerEl.setAttribute('aria-hidden', 'true');
  managerEl.innerHTML = '';
  clearPreviewUrls();
  statusMessage = '';
}

/**
 * Entry point called when clicking "Manage Photos".
 * Checks administrator session before revealing any private management controls.
 */
export async function openPhotoManager({ onChanged } = {}) {
  onChangedCallback = onChanged || null;
  ensureContainer();
  managerEl.classList.add('open');
  managerEl.setAttribute('aria-hidden', 'false');

  const session = await getAdminSession();
  if (!session.authenticated) {
    renderLoginModal(session);
    return;
  }

  await loadAndRenderConsole();
}

function renderLoginModal(session) {
  const isCloud = session.mode === 'cloud';
  const heading = isCloud ? 'Administrator Sign-In' : session.hasLocalPass ? 'Curator Unlock' : 'Create Curator Passcode';
  const subtitle = isCloud
    ? 'Sign in with your administrator password to manage the shared museum collection.'
    : session.hasLocalPass
      ? 'Enter your local curator passcode to manage photographs in this browser.'
      : 'First-time setup: choose a passcode (4+ chars) to protect management controls locally. For shared multi-device Vercel storage, set BLOB_READ_WRITE_TOKEN and ADMIN_PASSWORD.';

  managerEl.innerHTML = `
    <div class="mgr-backdrop"></div>
    <div class="mgr-auth-card" role="dialog" aria-modal="true" aria-label="Administrator sign in">
      <button class="mgr-close-x" id="auth-close" aria-label="Close">&times;</button>
      <p class="mgr-eyebrow">${isCloud ? 'Protected Shared Gallery' : 'Local Dev Mode'}</p>
      <h2 class="mgr-title">${escapeHtml(heading)}</h2>
      <p class="mgr-auth-note">${escapeHtml(subtitle)}</p>
      <form id="mgr-login-form">
        <input
          type="password"
          id="mgr-password-input"
          class="mgr-input"
          placeholder="${isCloud ? 'Administrator password' : 'Curator passcode'}"
          autocomplete="current-password"
          required
        />
        <p class="mgr-error" id="mgr-auth-error"></p>
        <button type="submit" class="btn-primary mgr-submit-btn">
          ${isCloud ? 'Sign In' : session.hasLocalPass ? 'Unlock Manager' : 'Set Passcode & Open'}
        </button>
      </form>
    </div>
  `;

  managerEl.querySelector('.mgr-backdrop').addEventListener('click', closeContainer);
  managerEl.querySelector('#auth-close').addEventListener('click', closeContainer);

  const input = managerEl.querySelector('#mgr-password-input');
  setTimeout(() => input?.focus(), 60);

  managerEl.querySelector('#mgr-login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errEl = managerEl.querySelector('#mgr-auth-error');
    errEl.textContent = '';
    try {
      await loginAdmin(input.value);
      await loadAndRenderConsole();
    } catch (err) {
      errEl.textContent = err.message || 'Sign-in failed.';
    }
  });
}

async function loadAndRenderConsole() {
  managerEl.innerHTML = `
    <div class="mgr-backdrop"></div>
    <div class="mgr-shell"><p class="mgr-loading">Loading museum collection…</p></div>
  `;
  allPhotos = await listPhotos();
  const settings = await loadMuseumSettings();
  renderConsole(settings);
}

function renderConsole(settings) {
  const mode = getStorageMode();
  const lifePhotos = sortPhotosChronologically(
    allPhotos.filter((p) => p.collection !== 'friendship' && p.section !== 'friendship')
  );
  const friendPhotos = getFriendshipPhotos(allPhotos);

  const filteredLife = sectionFilter === 'all'
    ? lifePhotos
    : lifePhotos.filter((p) => (p.section || 'general') === sectionFilter);

  const modeBadge = mode === 'cloud'
    ? '<span class="mgr-badge cloud">Cloud Storage · Shared</span>'
    : '<span class="mgr-badge local">Local Browser Storage</span>';

  managerEl.innerHTML = `
    <div class="mgr-backdrop"></div>
    <div class="mgr-shell" role="dialog" aria-modal="true" aria-label="Manage Museum Photos">
      <div class="mgr-header">
        <div>
          <p class="mgr-eyebrow">Curator Studio ${modeBadge}</p>
          <h2 class="mgr-title">Manage Museum Collection</h2>
        </div>
        <div class="mgr-header-actions">
          <button class="btn-ghost" id="mgr-logout">Sign Out</button>
          <button class="btn-primary mgr-done-btn" id="mgr-done">Save & View Museum</button>
        </div>
      </div>

      <div class="mgr-tabs">
        <button class="mgr-tab ${activeTab === 'life' ? 'active' : ''}" data-tab="life">
          Life Journey Gallery <span>(${lifePhotos.length})</span>
        </button>
        <button class="mgr-tab ${activeTab === 'friendship' ? 'active' : ''}" data-tab="friendship">
          Our Personal Memories <span>(${friendPhotos.length})</span>
        </button>
        <button class="mgr-tab ${activeTab === 'messages' ? 'active' : ''}" data-tab="messages">
          Messages & Greeting
        </button>
      </div>

      <div id="mgr-status" class="mgr-status" data-kind="${statusKind}" style="display:${statusMessage ? 'block' : 'none'}">
        ${escapeHtml(statusMessage)}
      </div>

      <div class="mgr-body">
        ${activeTab === 'life' ? renderPhotosTab(filteredLife, lifePhotos, 'life') : ''}
        ${activeTab === 'friendship' ? renderPhotosTab(friendPhotos, friendPhotos, 'friendship') : ''}
        ${activeTab === 'messages' ? renderMessagesTab(settings) : ''}
      </div>
    </div>
  `;

  bindConsoleEvents(settings, filteredLife, friendPhotos);
}

function renderPhotosTab(photos, allInCollection, collection) {
  const isLife = collection === 'life';
  const sectionOptionsHtml = `
    <option value="general">Life Journey (Unassigned)</option>
    ${LIFE_SECTIONS.map((s) => `<option value="${s.id}">${s.roman}. ${escapeHtml(s.title)}</option>`).join('')}
  `;

  const filterBar = isLife
    ? `
      <div class="mgr-filter-row">
        <label for="mgr-section-filter">Filter section:</label>
        <select id="mgr-section-filter" class="mgr-select">
          <option value="all" ${sectionFilter === 'all' ? 'selected' : ''}>All Sections (${allInCollection.length})</option>
          <option value="general" ${sectionFilter === 'general' ? 'selected' : ''}>Unassigned</option>
          ${LIFE_SECTIONS.map(
            (s) => `<option value="${s.id}" ${sectionFilter === s.id ? 'selected' : ''}>${s.roman}. ${escapeHtml(s.title)}</option>`
          ).join('')}
        </select>
        <label for="mgr-default-section">Upload into:</label>
        <select id="mgr-default-section" class="mgr-select">
          ${sectionOptionsHtml}
        </select>
      </div>
    `
    : `<p class="mgr-tab-intro">Upload and caption photographs together for the special warm golden friendship room at the far end of the museum.</p>`;

  const dropTitle = isLife
    ? 'Drop Life Journey photographs here or click to choose'
    : 'Drop Our Personal Memories photographs here or click to choose';

  const cardsHtml = photos.length === 0
    ? `<div class="mgr-empty">No photographs here yet. Upload one or more images above to bring this gallery to life.</div>`
    : photos.map((p, idx) => renderPhotoCard(p, idx, photos.length, collection)).join('');

  return `
    ${filterBar}
    <div class="mgr-dropzone" id="mgr-dropzone">
      <input type="file" id="mgr-file-input" accept="image/*" multiple hidden />
      <p class="mgr-drop-title">${dropTitle}</p>
      <p class="mgr-drop-sub">Supports multiple JPG, PNG, WebP images · Automatically optimized for smooth 3D rendering</p>
      <button type="button" class="btn-ghost" id="mgr-pick-files">Choose Photographs</button>
    </div>
    <div class="mgr-list">
      ${cardsHtml}
    </div>
  `;
}

function renderPhotoCard(p, idx, total, collection) {
  const thumbUrl = getPhotoPreviewUrl(p);
  const currentSec = p.section || 'general';
  const sectionSelect = collection === 'life'
    ? `
      <div class="mgr-field">
        <label>Gallery Section</label>
        <select class="mgr-select" data-field="section">
          <option value="general" ${currentSec === 'general' ? 'selected' : ''}>Unassigned (Life Journey)</option>
          ${LIFE_SECTIONS.map(
            (s) => `<option value="${s.id}" ${currentSec === s.id ? 'selected' : ''}>${s.roman}. ${escapeHtml(s.title)}</option>`
          ).join('')}
        </select>
      </div>
    `
    : '';

  return `
    <div class="mgr-card" data-id="${escapeHtml(p.id)}">
      <div class="mgr-thumb-wrap">
        <img src="${escapeHtml(thumbUrl)}" alt="${escapeHtml(p.caption || p.name)}" class="mgr-thumb" />
        <div class="mgr-thumb-actions">
          <button type="button" class="mgr-mini-btn" data-action="preview" title="Preview larger">Preview</button>
          <button type="button" class="mgr-mini-btn" data-action="replace" title="Replace image">Replace</button>
          <input type="file" class="mgr-replace-input" accept="image/*" hidden />
        </div>
      </div>

      <div class="mgr-fields">
        <div class="mgr-field-row">
          <div class="mgr-field flex-2">
            <label>Caption / Title</label>
            <input type="text" class="mgr-input" data-field="caption" value="${escapeHtml(p.caption || '')}" placeholder="e.g., Summer vacation by the lake" />
          </div>
          <div class="mgr-field">
            <label>Year</label>
            <input type="text" class="mgr-input" data-field="year" value="${escapeHtml(p.year || '')}" placeholder="e.g., 2012" />
          </div>
          <div class="mgr-field">
            <label>Age</label>
            <input type="text" class="mgr-input" data-field="age" value="${escapeHtml(p.age || '')}" placeholder="e.g., 10" />
          </div>
        </div>

        <div class="mgr-field-row">
          ${sectionSelect}
          <div class="mgr-field flex-2">
            <label>Personal Description / Story</label>
            <input type="text" class="mgr-input" data-field="description" value="${escapeHtml(p.description || '')}" placeholder="A memory behind this photograph…" />
          </div>
        </div>

        <div class="mgr-card-footer">
          <span class="mgr-file-meta">${escapeHtml(p.name || 'photo')} · ${p.width || '?'}×${p.height || '?'}</span>
          <div class="mgr-card-btns">
            <button type="button" class="mgr-mini-btn" data-action="up" ${idx === 0 ? 'disabled' : ''} title="Move earlier">↑ Up</button>
            <button type="button" class="mgr-mini-btn" data-action="down" ${idx === total - 1 ? 'disabled' : ''} title="Move later">↓ Down</button>
            <button type="button" class="mgr-mini-btn save" data-action="save">Save</button>
            <button type="button" class="mgr-mini-btn danger" data-action="delete">Remove</button>
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderMessagesTab(settings) {
  return `
    <form class="mgr-messages-form" id="mgr-messages-form">
      <div class="mgr-field">
        <label>Friendship Room Sign Title</label>
        <input type="text" class="mgr-input" name="friendshipRoomTitle" value="${escapeHtml(settings.friendshipRoomTitle)}" />
      </div>
      <div class="mgr-field">
        <label>Friendship Room Subtitle</label>
        <input type="text" class="mgr-input" name="friendshipRoomSubtitle" value="${escapeHtml(settings.friendshipRoomSubtitle)}" />
      </div>
      <div class="mgr-field">
        <label>Friendship Room Descriptions (one per line)</label>
        <textarea class="mgr-textarea" name="friendshipCaptions" rows="5">${escapeHtml((settings.friendshipCaptions || []).join('\n'))}</textarea>
      </div>
      <div class="mgr-field">
        <label>Final Emotional Message</label>
        <textarea class="mgr-textarea" name="finalMessageBody" rows="3">${escapeHtml(settings.finalMessageBody)}</textarea>
      </div>
      <div class="mgr-field">
        <label>Prominent Highlighted Sentence</label>
        <input type="text" class="mgr-input" name="finalMessageHighlight" value="${escapeHtml(settings.finalMessageHighlight)}" />
      </div>
      <div class="mgr-field">
        <label>Birthday Greeting</label>
        <input type="text" class="mgr-input" name="birthdayGreeting" value="${escapeHtml(settings.birthdayGreeting)}" />
      </div>
      <button type="submit" class="btn-primary mgr-save-msg-btn">Save Messages</button>
    </form>
  `;
}

function bindConsoleEvents(settings, visibleLife, visibleFriend) {
  managerEl.querySelector('.mgr-backdrop')?.addEventListener('click', closeAndRefresh);
  managerEl.querySelector('#mgr-done')?.addEventListener('click', closeAndRefresh);

  managerEl.querySelector('#mgr-logout')?.addEventListener('click', async () => {
    await logoutAdmin();
    closeContainer();
  });

  // Tab switching
  managerEl.querySelectorAll('.mgr-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeTab = btn.dataset.tab;
      statusMessage = '';
      renderConsole(settings);
    });
  });

  // Section filter
  const filterSelect = managerEl.querySelector('#mgr-section-filter');
  filterSelect?.addEventListener('change', (e) => {
    sectionFilter = e.target.value;
    renderConsole(settings);
  });

  // Upload zone
  const dropzone = managerEl.querySelector('#mgr-dropzone');
  const fileInput = managerEl.querySelector('#mgr-file-input');
  const pickBtn = managerEl.querySelector('#mgr-pick-files');

  const performUpload = async (files) => {
    if (!files || files.length === 0 || isBusy) return;
    isBusy = true;
    const defaultSection = activeTab === 'friendship'
      ? 'friendship'
      : (managerEl.querySelector('#mgr-default-section')?.value || 'general');
    const collection = activeTab === 'friendship' ? 'friendship' : 'life';

    try {
      const { added } = await handleUpload(
        files,
        { section: defaultSection, collection },
        (idx, total, name) => setStatus(`Optimizing & uploading ${idx}/${total}: ${name}…`, 'info')
      );
      allPhotos = await listPhotos();
      setStatus(`Added ${added.length} photograph${added.length !== 1 ? 's' : ''}.`, 'ok');
      renderConsole(settings);
      if (onChangedCallback) await onChangedCallback();
    } catch (err) {
      setStatus(err.message || 'Upload failed.', 'err');
    } finally {
      isBusy = false;
    }
  };

  pickBtn?.addEventListener('click', () => fileInput?.click());
  fileInput?.addEventListener('change', async (e) => {
    await performUpload(e.target.files);
    e.target.value = '';
  });

  if (dropzone) {
    ['dragenter', 'dragover'].forEach((evt) => {
      dropzone.addEventListener(evt, (e) => {
        e.preventDefault();
        dropzone.classList.add('dragging');
      });
    });
    ['dragleave', 'drop'].forEach((evt) => {
      dropzone.addEventListener(evt, (e) => {
        e.preventDefault();
        dropzone.classList.remove('dragging');
      });
    });
    dropzone.addEventListener('drop', async (e) => {
      await performUpload(e.dataTransfer?.files);
    });
  }

  // Per-card actions
  const visibleList = activeTab === 'friendship' ? visibleFriend : visibleLife;

  managerEl.querySelectorAll('.mgr-card').forEach((card) => {
    const idRaw = card.dataset.id;
    const photo = allPhotos.find((p) => String(p.id) === String(idRaw));
    if (!photo) return;

    const readPatch = () => {
      const patch = {};
      card.querySelectorAll('[data-field]').forEach((el) => {
        patch[el.dataset.field] = el.value.trim();
      });
      return patch;
    };

    card.querySelector('[data-action="save"]')?.addEventListener('click', async () => {
      try {
        setStatus('Saving changes…', 'info');
        await updatePhotoItem(photo.id, readPatch());
        allPhotos = await listPhotos();
        setStatus('Saved photograph details.', 'ok');
        renderConsole(settings);
        if (onChangedCallback) await onChangedCallback();
      } catch (err) {
        setStatus(err.message || 'Failed to save changes.', 'err');
      }
    });

    card.querySelector('[data-action="preview"]')?.addEventListener('click', () => {
      const previewMeta = { ...photo, ...readPatch() };
      openLightbox([{ url: getPhotoPreviewUrl(photo), meta: previewMeta }], 0);
    });

    const replaceInput = card.querySelector('.mgr-replace-input');
    card.querySelector('[data-action="replace"]')?.addEventListener('click', () => replaceInput?.click());
    replaceInput?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        setStatus(`Replacing image with ${file.name}…`, 'info');
        const processed = await processImageFile(file);
        await replacePhotoImage(photo.id, processed);
        clearPreviewUrls();
        allPhotos = await listPhotos();
        setStatus('Photograph image replaced.', 'ok');
        renderConsole(settings);
        if (onChangedCallback) await onChangedCallback();
      } catch (err) {
        setStatus(err.message || 'Failed to replace photograph.', 'err');
      } finally {
        e.target.value = '';
      }
    });

    card.querySelector('[data-action="delete"]')?.addEventListener('click', async () => {
      const label = photo.caption || photo.name || 'this photograph';
      const confirmed = window.confirm(`Permanently remove "${label}" from the museum?`);
      if (!confirmed) return;
      try {
        setStatus('Removing photograph…', 'info');
        await removePhotoItem(photo.id);
        clearPreviewUrls();
        allPhotos = await listPhotos();
        setStatus('Photograph removed.', 'ok');
        renderConsole(settings);
        if (onChangedCallback) await onChangedCallback();
      } catch (err) {
        setStatus(err.message || 'Failed to remove photograph.', 'err');
      }
    });

    const movePhoto = async (delta) => {
      const idx = visibleList.findIndex((item) => String(item.id) === String(photo.id));
      const targetIdx = idx + delta;
      if (idx === -1 || targetIdx < 0 || targetIdx >= visibleList.length) return;
      const reordered = [...visibleList];
      const [moved] = reordered.splice(idx, 1);
      reordered.splice(targetIdx, 0, moved);
      try {
        await reorderPhotoItems(reordered.map((item) => item.id));
        allPhotos = await listPhotos();
        setStatus('Order updated.', 'ok');
        renderConsole(settings);
        if (onChangedCallback) await onChangedCallback();
      } catch (err) {
        setStatus(err.message || 'Failed to reorder.', 'err');
      }
    };

    card.querySelector('[data-action="up"]')?.addEventListener('click', () => movePhoto(-1));
    card.querySelector('[data-action="down"]')?.addEventListener('click', () => movePhoto(1));
  });

  // Messages form
  const msgForm = managerEl.querySelector('#mgr-messages-form');
  msgForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(msgForm);
    const patch = {
      friendshipRoomTitle: String(fd.get('friendshipRoomTitle') || '').trim(),
      friendshipRoomSubtitle: String(fd.get('friendshipRoomSubtitle') || '').trim(),
      friendshipCaptions: String(fd.get('friendshipCaptions') || '')
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      finalMessageBody: String(fd.get('finalMessageBody') || '').trim(),
      finalMessageHighlight: String(fd.get('finalMessageHighlight') || '').trim(),
      birthdayGreeting: String(fd.get('birthdayGreeting') || '').trim(),
    };
    try {
      const saved = await saveMuseumSettings(patch);
      setStatus('Messages & birthday greeting saved.', 'ok');
      renderConsole(saved);
      if (onChangedCallback) await onChangedCallback();
    } catch (err) {
      setStatus(err.message || 'Failed to save messages.', 'err');
    }
  });
}

async function closeAndRefresh() {
  closeContainer();
  if (onChangedCallback) await onChangedCallback();
}
