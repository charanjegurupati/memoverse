import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { initDB } from './storage/db.js';
import { initOverlay, showOverlay, hideOverlay } from './ui/overlay.js';
import { initAudio, isMusicPlaying, setMusicEnabled } from './ui/audio.js';
import { openLightbox, isLightboxOpen } from './ui/lightbox.js';
import { buildMuseum } from './scene/museum.js';
import { PlayerController } from './controls/player.js';
import { createCollisionChecker } from './controls/collision.js';

// Renderer with soft shadows and ACES filmic tone mapping
const canvas = document.getElementById('canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

// Scene — warm luxury ivory atmosphere
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xf3ebe0);
scene.fog = new THREE.FogExp2(0xf3ebe0, 0.015);

// Realistic interior reflections for polished marble, crystal, and antique gold
const pmrem = new THREE.PMREMGenerator(renderer);
const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
scene.environment = envRT.texture;
pmrem.dispose();

// Camera
const camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.1, 120);

// Spawn pose: north end of foyer looking SOUTH (+Z) toward the grand archway & title
const SPAWN_POS = new THREE.Vector3(0, 1.65, -5.0);
const SPAWN_YAW = Math.PI; // faces +Z (south)
const PREVIEW_POS = new THREE.Vector3(0, 2.35, -5.9);

// Player controller
const player = new PlayerController(camera, canvas);

// Raycaster for photo inspection
const inspectRay = new THREE.Raycaster();
inspectRay.far = 6.8;
const screenCenter = new THREE.Vector2(0, 0);
let aimedPhoto = null;

// HUD refs
const reticleEl = document.getElementById('hud-reticle');
const inspectHintEl = document.getElementById('inspect-hint');

// State
let collisionCheck = null;
let museumHandle = null;
let mode = 'entrance'; // 'entrance' | 'entering' | 'tour' | 'inspecting' | 'paused'
let transitionStart = 0;
const TRANSITION_DURATION = 1.15; // seconds
const transitionFromPos = new THREE.Vector3();
const transitionFromQuat = new THREE.Quaternion();
const transitionToQuat = new THREE.Quaternion();

const clock = new THREE.Clock();
let elapsed = 0;
let lastLazyCheck = 0;
const hudMusicEl = document.getElementById('hud-music-pill');

function syncHudMusic() {
  if (!hudMusicEl) return;
  hudMusicEl.textContent = isMusicPlaying() ? '♪ Music On · M' : '♪ Music Off · M';
}
document.addEventListener('museum-audio-state', syncHudMusic);
syncHudMusic();

function showLoading() {
  document.getElementById('loading').classList.add('visible');
}

function hideLoading() {
  document.getElementById('loading').classList.remove('visible');
}

function clearAimedPhoto() {
  aimedPhoto = null;
  reticleEl?.classList.remove('active');
  inspectHintEl?.classList.remove('visible');
}

function findCurrentRoomIndex(pos) {
  const bounds = museumHandle?.roomBounds;
  if (!bounds) return -1;
  for (const b of bounds) {
    if (pos.x >= b.minX && pos.x <= b.maxX && pos.z >= b.minZ && pos.z <= b.maxZ) {
      return b.index;
    }
  }
  return -1;
}

function updatePhotoAim() {
  if (mode !== 'tour' || !museumHandle || museumHandle.photoMeshes.length === 0) {
    if (aimedPhoto) clearAimedPhoto();
    return;
  }

  const currentRoom = findCurrentRoomIndex(camera.position);
  inspectRay.setFromCamera(screenCenter, camera);
  const hits = inspectRay.intersectObjects(museumHandle.photoMeshes, false);

  if (hits.length > 0 && hits[0].object.userData?.roomIndex === currentRoom) {
    const hitMesh = hits[0].object;
    if (aimedPhoto !== hitMesh) {
      aimedPhoto = hitMesh;
      const meta = hitMesh.userData?.photoMeta || {};
      const label = (meta.caption || '').trim() || (meta.year ? `Memory (${meta.year})` : 'Photograph');
      if (inspectHintEl) {
        inspectHintEl.innerHTML = `Click or press <kbd>E</kbd> to view &middot; ${escapeHtml(label)}`;
        inspectHintEl.classList.add('visible');
      }
      reticleEl?.classList.add('active');
    }
  } else if (aimedPhoto) {
    clearAimedPhoto();
  }
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[c]));
}

function openAimedPhoto() {
  if (!aimedPhoto || !museumHandle) return;
  const viewIndex = aimedPhoto.userData?.viewIndex;
  if (typeof viewIndex !== 'number' || !museumHandle.viewItems[viewIndex]) return;

  mode = 'inspecting';
  clearAimedPhoto();
  player.unlock();

  openLightbox(museumHandle.viewItems, viewIndex, {
    onClose: () => {
      mode = 'tour';
      player.lock();
    },
  });
}

async function rebuildMuseum() {
  clearAimedPhoto();
  if (museumHandle) {
    scene.remove(museumHandle.museumGroup);
    museumHandle.dispose();
    museumHandle = null;
    collisionCheck = null;
  }

  museumHandle = await buildMuseum();
  scene.add(museumHandle.museumGroup);
  collisionCheck = createCollisionChecker(museumHandle.collisionMeshes);
  museumHandle.lazyLoader?.preloadNearest(SPAWN_POS, 12);
  museumHandle.lazyLoader?.update(SPAWN_POS, 34);
}

async function waitForFonts(timeoutMs = 1200) {
  if (!document.fonts?.ready) return;
  await Promise.race([
    document.fonts.ready.catch(() => {}),
    new Promise((resolve) => setTimeout(resolve, timeoutMs)),
  ]);
}

async function init() {
  await Promise.all([initDB(), waitForFonts()]);
  initAudio();

  initOverlay({
    onStart: beginJourney,
    onResume: resumeJourney,
    onReturnToEntrance: returnToEntrance,
    onPhotosChanged: async () => {
      await rebuildMuseum();
    },
  });

  showLoading();
  try {
    await rebuildMuseum();
    player.setPose(PREVIEW_POS.x, PREVIEW_POS.y, PREVIEW_POS.z, SPAWN_YAW, -0.06);
  } catch (err) {
    console.error('Failed to build initial museum:', err);
  } finally {
    hideLoading();
  }

  animate();
}

function beginJourney() {
  if (!museumHandle) return;

  transitionFromPos.copy(camera.position);
  transitionFromQuat.copy(camera.quaternion);
  const targetEuler = new THREE.Euler(0, SPAWN_YAW, 0, 'YXZ');
  transitionToQuat.setFromEuler(targetEuler);

  transitionStart = elapsed;
  mode = 'entering';
  hideOverlay({ smooth: true });
  player.lock();
}

function resumeJourney() {
  mode = 'tour';
  hideOverlay({ smooth: false });
  player.lock();
}

function pauseJourney() {
  if (mode !== 'tour' && mode !== 'entering') return;
  mode = 'paused';
  clearAimedPhoto();
  player.unlock();
  showOverlay('paused');
}

function returnToEntrance() {
  mode = 'entrance';
  clearAimedPhoto();
  player.unlock();
  player.setPose(PREVIEW_POS.x, PREVIEW_POS.y, PREVIEW_POS.z, SPAWN_YAW, -0.06);
  showOverlay('entrance');
}

// Pointer lock released (e.g. ESC key) -> pause gracefully unless inspecting a photo
document.addEventListener('pointerlockchange', () => {
  if (!document.pointerLockElement && (mode === 'tour' || mode === 'entering') && !isLightboxOpen()) {
    pauseJourney();
  }
});

// Clicking while walking opens the aimed photo (or re-locks pointer)
canvas.addEventListener('mousedown', (e) => {
  if (e.button !== 0) return;
  if (mode === 'tour' && document.pointerLockElement && aimedPhoto) {
    openAimedPhoto();
  } else if ((mode === 'tour' || mode === 'entering') && !document.pointerLockElement && !isLightboxOpen()) {
    player.lock();
  }
});

// Press E to inspect the photo currently in view, or M to toggle music
document.addEventListener('keydown', (e) => {
  if (e.code === 'KeyE' && mode === 'tour' && aimedPhoto && !isLightboxOpen()) {
    openAimedPhoto();
  } else if (e.code === 'KeyM' && (mode === 'tour' || mode === 'paused') && !isLightboxOpen()) {
    setMusicEnabled(!isMusicPlaying());
  }
});

// Resize
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Ambient scene animations
function updateAmbientAnimations(delta, t) {
  if (!museumHandle) return;

  const { chandeliers, dustSystems, glowMaterials = [], emberSystems = [] } = museumHandle.animatedObjects;

  for (let i = 0; i < chandeliers.length; i++) {
    const ch = chandeliers[i];
    ch.rotation.y = Math.sin(t * 0.14 + i * 1.7) * 0.025;
  }

  for (const pts of dustSystems) {
    const posAttr = pts.geometry.getAttribute('position');
    const speeds = pts.userData.speeds;
    const maxH = pts.userData.maxHeight || 7;
    for (let i = 0; i < posAttr.count; i++) {
      let y = posAttr.getY(i) + speeds[i] * delta * 0.35;
      if (y > maxH) y = 0.8;
      const x = posAttr.getX(i) + Math.sin(t * 0.4 + i) * delta * 0.03;
      posAttr.setXY(i, x, y);
    }
    posAttr.needsUpdate = true;
  }

  // Gentle emotional golden glow pulse on the finale wall display
  for (const gm of glowMaterials) {
    gm.opacity = 0.56 + Math.sin(t * 1.15) * 0.18;
  }

  // Delicate rising golden stardust particles in front of the final message
  for (const embers of emberSystems) {
    const posAttr = embers.geometry.getAttribute('position');
    const speeds = embers.userData.speeds;
    const minY = embers.userData.minY ?? -2.4;
    const maxY = embers.userData.maxY ?? 2.8;
    for (let i = 0; i < posAttr.count; i++) {
      let y = posAttr.getY(i) + speeds[i] * delta * 0.42;
      if (y > maxY) y = minY;
      const x = posAttr.getX(i) + Math.sin(t * 0.7 + i * 1.3) * delta * 0.06;
      posAttr.setXY(i, x, y);
    }
    posAttr.needsUpdate = true;
  }
}

// Main render loop
function animate() {
  requestAnimationFrame(animate);
  const delta = Math.min(clock.getDelta(), 0.05);
  elapsed += delta;

  updateAmbientAnimations(delta, elapsed);

  // Smoothly blur photos located in OTHER rooms and sharpen photos in the visitor's current room
  if (museumHandle?.lazyLoader) {
    museumHandle.lazyLoader.updateBlurState(findCurrentRoomIndex(camera.position), delta);
  }

  if (mode === 'entrance') {
    const driftX = Math.sin(elapsed * 0.22) * 0.42;
    const driftY = PREVIEW_POS.y + Math.sin(elapsed * 0.35) * 0.08;
    camera.position.set(driftX, driftY, PREVIEW_POS.z);
    camera.lookAt(0, 3.0, 5.5);
  } else if (mode === 'entering') {
    const raw = Math.min((elapsed - transitionStart) / TRANSITION_DURATION, 1);
    const ease = raw < 0.5 ? 2 * raw * raw : 1 - Math.pow(-2 * raw + 2, 2) / 2;

    camera.position.lerpVectors(transitionFromPos, SPAWN_POS, ease);
    camera.quaternion.slerpQuaternions(transitionFromQuat, transitionToQuat, ease);

    if (raw >= 1) {
      player.setPose(SPAWN_POS.x, SPAWN_POS.y, SPAWN_POS.z, SPAWN_YAW, 0);
      mode = 'tour';
    }
  } else if (mode === 'tour') {
    player.update(delta, collisionCheck);
    updatePhotoAim();
    if (elapsed - lastLazyCheck > 0.25 && museumHandle?.lazyLoader) {
      lastLazyCheck = elapsed;
      museumHandle.lazyLoader.update(camera.position, 28);
    }
  }

  renderer.render(scene, camera);
}

init();
