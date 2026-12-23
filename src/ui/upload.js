import { addPhotoItem, countPhotos } from '../storage/repository.js';

const MAX_TEXTURE_SIZE = 2048;

/**
 * Downscale an image if it exceeds MAX_TEXTURE_SIZE on its longest edge.
 * Returns { blob, width, height, name } with the optimized image.
 */
export async function processImageFile(file) {
  const bitmap = await createImageBitmap(file);
  const { width, height } = bitmap;

  if (width <= MAX_TEXTURE_SIZE && height <= MAX_TEXTURE_SIZE && file.size <= 1_800_000) {
    bitmap.close();
    return { blob: file, width, height, name: file.name };
  }

  const scale = Math.min(1, MAX_TEXTURE_SIZE / Math.max(width, height));
  const newW = Math.round(width * scale);
  const newH = Math.round(height * scale);

  const canvas = typeof OffscreenCanvas !== 'undefined'
    ? new OffscreenCanvas(newW, newH)
    : Object.assign(document.createElement('canvas'), { width: newW, height: newH });

  const ctx = canvas.getContext('2d');
  ctx.drawImage(bitmap, 0, 0, newW, newH);
  bitmap.close();

  let blob;
  if (typeof canvas.convertToBlob === 'function') {
    blob = await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.88 });
  } else {
    blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.88));
  }

  return { blob, width: newW, height: newH, name: file.name };
}

/**
 * Process and save one or more uploaded files with optional default section/collection.
 */
export async function handleUpload(fileList, defaults = {}, onProgress = null) {
  const validFiles = [...fileList].filter((f) => f.type.startsWith('image/'));
  const added = [];

  for (let i = 0; i < validFiles.length; i++) {
    const file = validFiles[i];
    if (onProgress) onProgress(i + 1, validFiles.length, file.name);
    const processed = await processImageFile(file);
    const saved = await addPhotoItem({
      ...processed,
      section: defaults.section || 'general',
      collection: defaults.collection || 'life',
      caption: '',
      year: defaults.year || '',
      age: defaults.age || '',
      description: '',
    });
    added.push(saved);
  }

  const total = await countPhotos();
  return { total, added };
}
