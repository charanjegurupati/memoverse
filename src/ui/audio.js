const TRACKS = [
  '/personal-museum-bg-songs/bg_music_1.mp3',
  '/personal-museum-bg-songs/bg_music_2.mp3',
  '/personal-museum-bg-songs/bg_music_3.mp3',
];

let audioEl = null;
let currentTrack = 0;
let isPlaying = false;
let targetVolume = 0.35;
let fadeTimer = null;

function stopFade() {
  if (fadeTimer) {
    clearInterval(fadeTimer);
    fadeTimer = null;
  }
}

function fadeVolumeTo(goal, durationMs = 600, onDone = null) {
  if (!audioEl) return;
  stopFade();
  const start = audioEl.volume;
  const steps = 15;
  let step = 0;
  fadeTimer = setInterval(() => {
    step++;
    const t = Math.min(1, step / steps);
    audioEl.volume = Math.max(0, Math.min(1, start + (goal - start) * t));
    if (t >= 1) {
      stopFade();
      if (onDone) onDone();
    }
  }, Math.max(16, Math.round(durationMs / steps)));
}

function loadTrack(index) {
  if (!audioEl) return;
  audioEl.src = TRACKS[index];
  audioEl.load();
}

function playNext() {
  currentTrack = (currentTrack + 1) % TRACKS.length;
  loadTrack(currentTrack);
  if (isPlaying) {
    audioEl.volume = targetVolume;
    audioEl.play().catch(() => {});
  }
}

function emitState() {
  document.dispatchEvent(
    new CustomEvent('museum-audio-state', {
      detail: { playing: isPlaying, volume: targetVolume, track: currentTrack + 1 },
    })
  );
}

export function setMusicEnabled(enabled) {
  if (!audioEl) return;
  isPlaying = Boolean(enabled);

  if (isPlaying) {
    audioEl.muted = false;
    audioEl.volume = 0.0;
    audioEl.play().then(() => {
      fadeVolumeTo(targetVolume, 700);
    }).catch(() => {
      isPlaying = false;
      emitState();
    });
  } else {
    fadeVolumeTo(0, 350, () => {
      if (!isPlaying && audioEl) audioEl.pause();
    });
  }

  emitState();
}

export function setMusicVolume(vol) {
  const clamped = Math.max(0, Math.min(1, Number(vol)));
  targetVolume = clamped;
  localStorage.setItem('museum-volume', String(clamped));
  if (audioEl && isPlaying) {
    stopFade();
    audioEl.volume = clamped;
  }
  emitState();
}

export function isMusicPlaying() {
  return isPlaying;
}

export function getMusicVolume() {
  return targetVolume;
}

/**
 * Initialize background audio.
 * Music is DISABLED by default and never autoplays until the visitor explicitly starts it.
 */
export function initAudio() {
  audioEl = document.getElementById('bg-music');
  if (!audioEl) return;

  const savedVol = parseFloat(localStorage.getItem('museum-volume'));
  targetVolume = Number.isFinite(savedVol) ? Math.max(0, Math.min(1, savedVol)) : 0.35;
  audioEl.volume = 0;
  audioEl.muted = false;
  isPlaying = false;

  loadTrack(currentTrack);
  audioEl.addEventListener('ended', playNext);

  document.addEventListener('museum-mute-toggle', (e) => {
    setMusicEnabled(!e.detail.muted);
  });

  document.addEventListener('museum-volume-change', (e) => {
    setMusicVolume(e.detail.volume);
  });
}
