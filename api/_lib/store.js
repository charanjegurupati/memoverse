import crypto from 'node:crypto';

const MANIFEST_PATH = 'museum/manifest.json';

const DEFAULT_SETTINGS = {
  entranceTitle: 'A Journey Through Your Life',
  entranceSubtitle: 'Every picture holds a memory. Every memory tells a story.',
  friendshipRoomTitle: 'Our Personal Memories',
  friendshipRoomSubtitle: 'The moments we will always carry',
  friendshipCaptions: [
    'The moments we will never forget.',
    'The memories that made us laugh.',
    'The crazy moments.',
    'The days that brought us closer.',
    'The memories we will always carry.',
  ],
  finalMessageBody:
    'Our journey may take us to different places, and time may change many things, but one thing will always remain the same.',
  finalMessageHighlight: 'Our bond stays until our last breath.',
  birthdayGreeting: 'Happy Birthday, My Friend ❤️',
};

export function isBlobConfigured() {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

async function getBlobSdk() {
  return import('@vercel/blob');
}

export async function readManifest() {
  const { list } = await getBlobSdk();
  const { blobs } = await list({ prefix: MANIFEST_PATH, limit: 10 });
  const match = blobs.find((b) => b.pathname === MANIFEST_PATH) || blobs[0];
  if (!match) {
    return { photos: [], settings: { ...DEFAULT_SETTINGS }, updatedAt: Date.now() };
  }

  const res = await fetch(match.url, { cache: 'no-store' });
  if (!res.ok) {
    return { photos: [], settings: { ...DEFAULT_SETTINGS }, updatedAt: Date.now() };
  }
  const data = await res.json();
  return {
    photos: Array.isArray(data.photos) ? data.photos : [],
    settings: { ...DEFAULT_SETTINGS, ...(data.settings || {}) },
    updatedAt: data.updatedAt || Date.now(),
  };
}

export async function writeManifest(manifest) {
  const { put } = await getBlobSdk();
  const payload = JSON.stringify({
    photos: manifest.photos || [],
    settings: { ...DEFAULT_SETTINGS, ...(manifest.settings || {}) },
    updatedAt: Date.now(),
  });

  await put(MANIFEST_PATH, payload, {
    access: 'public',
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: 'application/json',
  });
}

const ALLOWED_IMAGE_TYPES = new Map([
  ['image/jpeg', 'jpg'],
  ['image/jpg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
  ['image/gif', 'gif'],
]);

const MAX_UPLOAD_BYTES = 4 * 1024 * 1024; // 4 MB decoded

export function decodeImageDataUrl(dataUrl) {
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) {
    throw new Error('Invalid image format.');
  }
  const comma = dataUrl.indexOf(',');
  if (comma === -1) throw new Error('Malformed image data.');
  const meta = dataUrl.slice(5, comma); // e.g. image/jpeg;base64
  const mime = meta.split(';')[0].toLowerCase();
  const ext = ALLOWED_IMAGE_TYPES.get(mime);
  if (!ext) {
    throw new Error('Unsupported image type. Please upload JPG, PNG, WebP, or GIF.');
  }
  const b64 = dataUrl.slice(comma + 1);
  const buffer = Buffer.from(b64, 'base64');
  if (buffer.length > MAX_UPLOAD_BYTES) {
    throw new Error('Image is too large after compression (max 4 MB).');
  }
  return { buffer, mime, ext };
}

export async function uploadImageBlob(dataUrl, originalName = 'memory') {
  const { put } = await getBlobSdk();
  const { buffer, mime, ext } = decodeImageDataUrl(dataUrl);
  const safeSlug = String(originalName)
    .replace(/\.[^/.]+$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40) || 'memory';

  const id = crypto.randomUUID();
  const pathname = `museum/photos/${safeSlug}-${id}.${ext}`;
  const blob = await put(pathname, buffer, {
    access: 'public',
    addRandomSuffix: false,
    contentType: mime,
  });

  return { id, url: blob.url, pathname };
}

export async function deleteImageBlob(url) {
  if (!url) return;
  try {
    const { del } = await getBlobSdk();
    await del(url);
  } catch {
    // Ignore already-deleted blob errors
  }
}

export async function readJsonBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const text = Buffer.concat(chunks).toString('utf8');
  return text ? JSON.parse(text) : {};
}
