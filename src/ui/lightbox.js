import { getSectionById, formatPhotoDateAge } from '../data/sections.js';

/**
 * Luxury enlarged photo lightbox viewer.
 * Shows the selected photograph with caption, year, age, section, description, and prev/next navigation.
 */

let modalEl = null;
let galleryItems = [];
let currentIndex = -1;
let onCloseCallback = null;
let keyHandler = null;

function ensureModal() {
  if (modalEl) return modalEl;

  modalEl = document.createElement('div');
  modalEl.id = 'photo-lightbox';
  modalEl.setAttribute('aria-hidden', 'true');
  modalEl.innerHTML = `
    <div class="lb-backdrop"></div>
    <div class="lb-shell" role="dialog" aria-modal="true" aria-label="Photograph view">
      <button class="lb-close" id="lb-close" aria-label="Close photograph view">&times;</button>
      <button class="lb-nav lb-prev" id="lb-prev" aria-label="Previous photograph">&#8249;</button>
      <button class="lb-nav lb-next" id="lb-next" aria-label="Next photograph">&#8250;</button>
      <div class="lb-content">
        <div class="lb-frame">
          <img id="lb-img" alt="Selected memory" />
        </div>
        <div class="lb-caption-panel">
          <p class="lb-section" id="lb-section"></p>
          <h2 class="lb-title" id="lb-title"></h2>
          <p class="lb-meta" id="lb-meta"></p>
          <p class="lb-desc" id="lb-desc"></p>
          <p class="lb-counter" id="lb-counter"></p>
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(modalEl);

  modalEl.querySelector('.lb-backdrop').addEventListener('click', closeLightbox);
  modalEl.querySelector('#lb-close').addEventListener('click', closeLightbox);
  modalEl.querySelector('#lb-prev').addEventListener('click', () => stepLightbox(-1));
  modalEl.querySelector('#lb-next').addEventListener('click', () => stepLightbox(1));

  // Smooth touch swipe left/right on mobile phones
  let swipeStartX = null;
  modalEl.addEventListener('touchstart', (e) => {
    if (e.touches.length === 1) swipeStartX = e.touches[0].clientX;
  }, { passive: true });
  modalEl.addEventListener('touchend', (e) => {
    if (swipeStartX === null || e.changedTouches.length !== 1) return;
    const dx = e.changedTouches[0].clientX - swipeStartX;
    swipeStartX = null;
    if (Math.abs(dx) > 55) stepLightbox(dx < 0 ? 1 : -1);
  }, { passive: true });

  return modalEl;
}

function renderItem(index) {
  if (!modalEl || index < 0 || index >= galleryItems.length) return;
  currentIndex = index;
  const item = galleryItems[index];
  const meta = item.meta || {};

  const img = modalEl.querySelector('#lb-img');
  img.src = item.url;
  img.alt = meta.caption || meta.name || 'Museum photograph';

  const section = getSectionById(meta.collection === 'friendship' ? 'friendship' : meta.section);
  const secEl = modalEl.querySelector('#lb-section');
  secEl.textContent = section.roman ? `Chapter ${section.roman} · ${section.title}` : section.title;

  const titleEl = modalEl.querySelector('#lb-title');
  const displayTitle = (meta.caption || '').trim() || cleanFilename(meta.name) || 'Treasured Memory';
  titleEl.textContent = displayTitle;

  const metaLine = formatPhotoDateAge(meta);
  const metaEl = modalEl.querySelector('#lb-meta');
  metaEl.textContent = metaLine;
  metaEl.style.display = metaLine ? 'block' : 'none';

  const descEl = modalEl.querySelector('#lb-desc');
  const desc = (meta.description || '').trim();
  descEl.textContent = desc;
  descEl.style.display = desc ? 'block' : 'none';

  const counterEl = modalEl.querySelector('#lb-counter');
  counterEl.textContent = `${index + 1} / ${galleryItems.length}`;

  const showNav = galleryItems.length > 1;
  modalEl.querySelector('#lb-prev').style.display = showNav ? 'flex' : 'none';
  modalEl.querySelector('#lb-next').style.display = showNav ? 'flex' : 'none';
}

function cleanFilename(name) {
  if (!name) return '';
  return String(name).replace(/\.[^/.]+$/, '').replace(/[-_]+/g, ' ').trim();
}

export function openLightbox(items, startIndex, { onClose } = {}) {
  if (!items || items.length === 0) return;
  ensureModal();
  galleryItems = items;
  onCloseCallback = onClose || null;

  renderItem(Math.max(0, Math.min(items.length - 1, startIndex)));

  modalEl.classList.add('open');
  modalEl.setAttribute('aria-hidden', 'false');

  if (!keyHandler) {
    keyHandler = (e) => {
      if (!isLightboxOpen()) return;
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeLightbox();
      } else if (e.code === 'ArrowLeft') {
        stepLightbox(-1);
      } else if (e.code === 'ArrowRight') {
        stepLightbox(1);
      }
    };
    document.addEventListener('keydown', keyHandler, true);
  }
}

export function stepLightbox(delta) {
  if (galleryItems.length <= 1) return;
  const next = (currentIndex + delta + galleryItems.length) % galleryItems.length;
  renderItem(next);
}

export function closeLightbox() {
  if (!modalEl || !modalEl.classList.contains('open')) return;
  modalEl.classList.remove('open');
  modalEl.setAttribute('aria-hidden', 'true');

  if (keyHandler) {
    document.removeEventListener('keydown', keyHandler, true);
    keyHandler = null;
  }

  const cb = onCloseCallback;
  onCloseCallback = null;
  if (cb) cb();
}

export function isLightboxOpen() {
  return Boolean(modalEl && modalEl.classList.contains('open'));
}
