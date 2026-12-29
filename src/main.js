import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { initDB } from './storage/db.js';
import { initOverlay, showOverlay, hideOverlay } from './ui/overlay.js';
import { initAudio, isMusicPlaying, setMusicEnabled } from './ui/audio.js';
import { openLightbox, isLightboxOpen } from './ui/lightbox.js';
import { isTouchDevice, createTouchControls } from './ui/touchControls.js';
import { buildMuseum } from './scene/museum.js';
import { PlayerController } from './controls/player.js';
import { createCollisionChecker } from './controls/collision.js';

// Renderer with soft shadows and ACES filmic tone mapping
const isTouch = isTouchDevice();
const canvas = document.getElementById('canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isTouch, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, isTouch ? 1.5 : 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.94;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

// Scene — rich warm sandstone-cream luxury atmosphere
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xd2c4ae);
scene.fog = new THREE.FogExp2(0xd2c4ae, 0.014);

// Realistic interior reflections for polished marble, crystal, and antique gold
const pmrem = new THREE.PMREMGenerator(renderer);
const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
scene.environment = envRT.texture;
pmrem.dispose();

// Camera (slightly wider FOV on portrait phones so framed photos stay comfortable to view)
const camera = new THREE.PerspectiveCamera(
  window.innerWidth / window.innerHeight < 0.85 ? 74 : 65,
  window.innerWidth / window.innerHeight,
  0.1,
  120
);

// Spawn pose: north end of foyer looking SOUTH (+Z) toward the grand archway & title
const SPAWN_POS = new THREE.Vector3(0, 1.65, -5.0);
const SPAWN_YAW = Math.PI; // faces +Z (south)
const PREVIEW_POS = new THREE.Vector3(0, 2.35, -5.9);

// Player controller
const player = new PlayerController(camera, canvas);

// Raycaster for photo inspection (desktop center reticle + mobile screen tap)
const inspectRay = new THREE.Raycaster();
inspectRay.far = 6.8;
const tapRay = new THREE.Raycaster();
tapRay.far = 8.5;
const screenCenter = new THREE.Vector2(0, 0);
const tapCoords = new THREE.Vector2();
let aimedPhoto = null;
let touchControls = null;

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
  if (isTouch) {
    hudMusicEl.textContent = isMusicPlaying() ? '♪ On' : '♪ Off';
  } else {
    hudMusicEl.textContent = isMusicPlaying() ? '♪ Music On · M' : '♪ Music Off · M';
  }
}
document.addEventListener('museum-audio-state', syncHudMusic);
hudMusicEl?.addEventListener('click', (e) => {
  e.stopPropagation();
  setMusicEnabled(!isMusicPlaying());
});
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
  if (isTouch || mode !== 'tour' || !museumHandle || museumHandle.photoMeshes.length === 0) {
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

function openPhotoByMesh(mesh) {
  if (!mesh || !museumHandle) return;
  const viewIndex = mesh.userData?.viewIndex;
  if (typeof viewIndex !== 'number' || !museumHandle.viewItems[viewIndex]) return;

  mode = 'inspecting';
  clearAimedPhoto();
  player.touchActive = false;
  touchControls?.hide();
  player.unlock();

  openLightbox(museumHandle.viewItems, viewIndex, {
    onClose: () => {
      mode = 'tour';
      if (isTouch) {
        player.touchActive = true;
        touchControls?.show();
      } else {
        player.lock();
      }
    },
  });
}

function openAimedPhoto() {
  openPhotoByMesh(aimedPhoto);
}

function handleTapAt(clientX, clientY) {
  if (mode !== 'tour' || !museumHandle || isLightboxOpen()) return;
  const rect = canvas.getBoundingClientRect();
  tapCoords.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  tapCoords.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  tapRay.setFromCamera(tapCoords, camera);
  const currentRoom = findCurrentRoomIndex(camera.position);
  const hits = tapRay.intersectObjects(museumHandle.photoMeshes, false);
  if (hits.length > 0 && hits[0].object.userData?.roomIndex === currentRoom) {
    openPhotoByMesh(hits[0].object);
  }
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
  museumHandle.lazyLoader?.preloadNearest(SPAWN_POS, 4);
  museumHandle.lazyLoader?.update(SPAWN_POS, 26);
}

async function waitForFonts(timeoutMs = 600) {
  if (!document.fonts?.ready) return;
  await Promise.race([
    document.fonts.ready.catch(() => {}),
    new Promise((resolve) => setTimeout(resolve, timeoutMs)),
  ]);
}

async function init() {
  await Promise.all([initDB(), waitForFonts()]);
  initAudio();

  if (isTouch) {
    touchControls = createTouchControls({
      canvas,
      onMove: (x, z) => player.setVirtualMove(x, z),
      onLook: (dx, dy) => player.lookBy(dx, dy, 0.0085, true),
      onTap: (x, y) => handleTapAt(x, y),
      onPause: () => pauseJourney(),
    });
  }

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
  if (isTouch) {
    player.touchActive = true;
    touchControls?.show();
  } else {
    player.lock();
  }
}

function resumeJourney() {
  mode = 'tour';
  hideOverlay({ smooth: false });
  if (isTouch) {
    player.touchActive = true;
    touchControls?.show();
  } else {
    player.lock();
  }
}

function pauseJourney() {
  if (mode !== 'tour' && mode !== 'entering') return;
  mode = 'paused';
  clearAimedPhoto();
  player.touchActive = false;
  touchControls?.hide();
  player.unlock();
  showOverlay('paused');
}

function returnToEntrance() {
  mode = 'entrance';
  clearAimedPhoto();
  player.touchActive = false;
  touchControls?.hide();
  player.unlock();
  player.setPose(PREVIEW_POS.x, PREVIEW_POS.y, PREVIEW_POS.z, SPAWN_YAW, -0.06);
  showOverlay('entrance');
}

// Pointer lock released (e.g. ESC key) -> pause gracefully unless inspecting a photo or on touch
document.addEventListener('pointerlockchange', () => {
  if (!isTouch && !document.pointerLockElement && (mode === 'tour' || mode === 'entering') && !isLightboxOpen()) {
    pauseJourney();
  }
});

// Clicking while walking opens the aimed photo (or re-locks pointer on desktop)
canvas.addEventListener('mousedown', (e) => {
  if (isTouch || e.button !== 0) return;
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

// Resize (adjusts FOV slightly for portrait phone screens)
window.addEventListener('resize', () => {
  const aspect = window.innerWidth / window.innerHeight;
  camera.aspect = aspect;
  camera.fov = aspect < 0.85 ? 74 : 65;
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
      museumHandle.lazyLoader.update(camera.position, 42);
    }
  }

  renderer.render(scene, camera);
}

init();
