import * as THREE from 'three';

/**
 * Shared lazy photo texture loader with:
 * - distance-based loading
 * - ultra-lightweight soft-blur preview texture for photos viewed from OTHER rooms
 * - smooth opacity crossfade as the visitor walks into the photo's room
 * - safe GPU disposal
 */

function createBlurredTextureFromImage(image) {
  const w = 64;
  const aspect = (image.width && image.height) ? (image.width / image.height) : 1.33;
  const h = Math.max(24, Math.round(w / Math.max(0.4, Math.min(2.6, aspect))));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // Slight bleed scale prevents dark edge vignette from canvas blur kernel
  ctx.filter = 'blur(4px)';
  ctx.drawImage(image, -6, -6, w + 12, h + 12);
  ctx.filter = 'none';

  // Soft misty veil so blurred distant photos feel dreamy & museum-like
  ctx.fillStyle = 'rgba(245, 238, 224, 0.14)';
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  return tex;
}

export function createLazyPhotoLoader() {
  const loader = new THREE.TextureLoader();
  loader.setCrossOrigin('anonymous');

  const entries = [];
  const loadedTextures = new Set();
  const worldPos = new THREE.Vector3();
  let disposed = false;

  function register(mesh, url, { blurMesh = null, roomIndex = 0 } = {}) {
    entries.push({
      mesh,
      blurMesh,
      url,
      roomIndex,
      state: 'idle',
      currentBlurOpacity: 1,
    });
  }

  function loadEntry(entry) {
    if (disposed || entry.state !== 'idle' || !entry.url) return;
    entry.state = 'loading';

    loader.load(
      entry.url,
      (texture) => {
        if (disposed) {
          texture.dispose();
          return;
        }
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = 4;
        texture.generateMipmaps = true;
        loadedTextures.add(texture);

        const mat = entry.mesh.material;
        if (mat) {
          mat.map = texture;
          mat.color.setHex(0xffffff);
          mat.needsUpdate = true;
        }

        if (entry.blurMesh && texture.image) {
          try {
            const blurTex = createBlurredTextureFromImage(texture.image);
            loadedTextures.add(blurTex);
            entry.blurMesh.material.map = blurTex;
            entry.blurMesh.material.color.setHex(0xffffff);
            entry.blurMesh.material.needsUpdate = true;
            entry.blurMesh.visible = true;
          } catch {
            // If cross-origin canvas taint ever occurs, fail gracefully without crashing
            entry.blurMesh.visible = false;
          }
        }

        entry.state = 'loaded';
      },
      undefined,
      () => {
        entry.state = 'error';
      }
    );
  }

  /**
   * Load nearby photos within `radius` meters of `cameraPos`.
   */
  function update(cameraPos, radius = 32) {
    if (disposed) return;
    const rSq = radius * radius;
    for (const entry of entries) {
      if (entry.state !== 'idle') continue;
      entry.mesh.getWorldPosition(worldPos);
      if (worldPos.distanceToSquared(cameraPos) <= rSq) {
        loadEntry(entry);
      }
    }
  }

  /**
   * Smoothly sharpen photos in the visitor's current room and softly blur photos in all other rooms.
   */
  function updateBlurState(currentRoomIndex, delta) {
    if (disposed) return;
    const rate = 1 - Math.exp(-7.5 * Math.min(delta, 0.05));

    for (const entry of entries) {
      if (!entry.blurMesh || entry.state !== 'loaded') continue;
      const target = entry.roomIndex === currentRoomIndex ? 0 : 1;
      entry.currentBlurOpacity += (target - entry.currentBlurOpacity) * rate;
      if (Math.abs(target - entry.currentBlurOpacity) < 0.01) {
        entry.currentBlurOpacity = target;
      }
      entry.blurMesh.material.opacity = entry.currentBlurOpacity;
      entry.blurMesh.visible = entry.currentBlurOpacity > 0.015;
    }
  }

  /**
   * Force-load the closest N photos immediately (great for seeing blurred teasers in the next room).
   */
  function preloadNearest(cameraPos, count = 8) {
    if (disposed) return;
    const ranked = entries
      .filter((e) => e.state === 'idle')
      .map((e) => {
        e.mesh.getWorldPosition(worldPos);
        return { entry: e, dSq: worldPos.distanceToSquared(cameraPos) };
      })
      .sort((a, b) => a.dSq - b.dSq)
      .slice(0, count);

    for (const { entry } of ranked) loadEntry(entry);
  }

  function dispose() {
    disposed = true;
    for (const tex of loadedTextures) {
      tex.dispose();
    }
    loadedTextures.clear();
    entries.length = 0;
  }

  return { register, update, updateBlurState, preloadNearest, dispose };
}
