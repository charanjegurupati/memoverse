import { countPhotos } from '../storage/repository.js';
import { openPhotoManager } from './manager.js';
import { isMusicPlaying, setMusicEnabled, getMusicVolume, setMusicVolume } from './audio.js';

let callbacks = {
  onStart: null,
  onResume: null,
  onReturnToEntrance: null,
  onPhotosChanged: null,
};

let photoCount = 0;
let currentMode = 'entrance'; // 'entrance' | 'paused'

export function initOverlay({ onStart, onResume, onReturnToEntrance, onPhotosChanged }) {
  callbacks = { onStart, onResume, onReturnToEntrance, onPhotosChanged };
  renderEntrance();

  document.addEventListener('museum-audio-state', () => {
    const btn = document.getElementById('mute-btn');
    if (btn) updateMusicButton(btn);
  });
}

function renderEntrance() {
  currentMode = 'entrance';
  const overlay = document.getElementById('overlay');
  const vol = Math.round(getMusicVolume() * 100);

  overlay.innerHTML = `
    <div class="entrance-card">
      <p class="eyebrow">A Private Birthday Museum</p>
      <div class="ornament"><span></span><i></i><span></span></div>
      <h1>A Journey Through<br/>Your Life</h1>
      <p class="subtitle">Every picture holds a memory. Every memory tells a story.</p>
      <button class="btn-primary" id="start-btn">Begin the Journey</button>
      <p class="photo-meta-line" id="photo-count"></p>

      <div class="secondary-actions">
        <button class="btn-ghost" id="manage-btn" title="Administrator sign-in required">🔒 Manage Photos</button>
        <div class="music-inline">
          <button class="btn-ghost" id="mute-btn">♪ Music: Off</button>
          <input type="range" class="vol-slider" id="vol-slider" min="0" max="100" value="${vol}" title="Music volume" />
        </div>
      </div>

      <p class="controls-hint-row">
        <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> Move &nbsp;·&nbsp;
        <kbd>Mouse</kbd> Look around &nbsp;·&nbsp;
        <kbd>ESC</kbd> Pause
      </p>
    </div>
  `;

  bindSharedControls();
  refreshPhotoCount();

  document.getElementById('start-btn')?.addEventListener('click', () => {
    if (callbacks.onStart) callbacks.onStart();
  });
}

function renderPaused() {
  currentMode = 'paused';
  const overlay = document.getElementById('overlay');
  const vol = Math.round(getMusicVolume() * 100);

  overlay.innerHTML = `
    <div class="entrance-card">
      <p class="eyebrow">Exhibition Paused</p>
      <div class="ornament"><span></span><i></i><span></span></div>
      <h1 style="font-size: 40px;">Take a Moment</h1>
      <p class="subtitle" style="margin-bottom: 28px;">Continue exploring whenever you are ready.</p>
      <button class="btn-primary" id="resume-btn">Resume Walking</button>

      <div class="secondary-actions">
        <button class="btn-ghost" id="back-entrance-btn">Back to Entrance</button>
        <button class="btn-ghost" id="manage-btn" title="Administrator sign-in required">🔒 Manage Photos</button>
        <div class="music-inline">
          <button class="btn-ghost" id="mute-btn">♪ Music: Off</button>
          <input type="range" class="vol-slider" id="vol-slider" min="0" max="100" value="${vol}" title="Music volume" />
        </div>
      </div>

      <p class="controls-hint-row">
        <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> Move &nbsp;·&nbsp;
        <kbd>Shift</kbd> Faster &nbsp;·&nbsp;
        <kbd>Mouse</kbd> Look around &nbsp;·&nbsp;
        <kbd>ESC</kbd> Pause
      </p>
    </div>
  `;

  bindSharedControls();

  document.getElementById('resume-btn')?.addEventListener('click', () => {
    if (callbacks.onResume) callbacks.onResume();
  });

  document.getElementById('back-entrance-btn')?.addEventListener('click', () => {
    if (callbacks.onReturnToEntrance) callbacks.onReturnToEntrance();
  });
}

function bindSharedControls() {
  const manageBtn = document.getElementById('manage-btn');
  manageBtn?.addEventListener('click', () => {
    openPhotoManager({
      onChanged: async () => {
        await refreshPhotoCount();
        if (callbacks.onPhotosChanged) await callbacks.onPhotosChanged();
      },
    });
  });

  bindAudioControls();
}

function bindAudioControls() {
  const muteBtn = document.getElementById('mute-btn');
  const volSlider = document.getElementById('vol-slider');

  if (muteBtn) {
    updateMusicButton(muteBtn);
    muteBtn.addEventListener('click', () => {
      setMusicEnabled(!isMusicPlaying());
      updateMusicButton(muteBtn);
    });
  }

  volSlider?.addEventListener('input', (e) => {
    setMusicVolume(Number(e.target.value) / 100);
  });
}

function updateMusicButton(btn) {
  btn.textContent = isMusicPlaying() ? '♪ Music: On' : '♪ Music: Off';
}

async function refreshPhotoCount() {
  photoCount = await countPhotos();
  updatePhotoCountUI();
}

function updatePhotoCountUI() {
  const el = document.getElementById('photo-count');
  if (!el) return;

  if (photoCount === 0) {
    el.textContent = 'Entrance ready — sign in to curate photographs for the exhibition';
  } else {
    el.textContent = `${photoCount} photograph${photoCount !== 1 ? 's' : ''} curated for the exhibition`;
  }
}

export function showOverlay(mode = 'entrance') {
  const overlay = document.getElementById('overlay');
  const hud = document.getElementById('hud');
  hud?.classList.remove('visible');

  if (mode === 'paused') {
    renderPaused();
  } else {
    renderEntrance();
  }

  overlay.classList.remove('hidden', 'fade-out');
}

export function hideOverlay({ smooth = true } = {}) {
  const overlay = document.getElementById('overlay');
  const hud = document.getElementById('hud');

  if (smooth) {
    overlay.classList.add('fade-out');
    setTimeout(() => {
      if (overlay.classList.contains('fade-out')) {
        overlay.classList.add('hidden');
      }
    }, 850);
  } else {
    overlay.classList.add('hidden');
  }

  hud?.classList.add('visible');
}

export function getOverlayMode() {
  return currentMode;
}
