import * as THREE from 'three';

/**
 * Prioritized lazy photo texture loader with:
 * - nearest-first concurrency queue (max 4 simultaneous downloads so closest photos pop in first)
 * - ultra-lightweight soft-blur preview texture for photos viewed from OTHER rooms
 * - deferred blur canvas generation so image decode never stutters animation frames
 * - smooth opacity crossfade as the visitor walks into the photo's room
 * - safe GPU disposal
 */

const MAX_CONCURRENT = 4;

function createBlurredTextureFromImage(image) {
  const w = 48;
  const aspect = (image.width && image.height) ? (image.width / image.height) : 1.33;
  const h = Math.max(18, Math.round(w / Math.max(0.4, Math.min(2.6, aspect))));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  ctx.filter = 'blur(3.5px)';
  ctx.drawImage(image, -4, -4, w + 8, h + 8);
  ctx.filter = 'none';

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
  const queue = [];
  const loadedTextures = new Set();
  const worldPos = new THREE.Vector3();
  let inFlight = 0;
  let disposed = false;

  function register(mesh, url, { blurMesh = null, roomIndex = 0 } = {}) {
    entries.push({
      mesh,
      blurMesh,
      url,
      roomIndex,
      state: 'idle', // 'idle' | 'queued' | 'loading' | 'loaded' | 'error'
      currentBlurOpacity: 1,
      priority: Infinity,
    });
  }

  function pumpQueue() {
    if (disposed) return;
    while (inFlight < MAX_CONCURRENT && queue.length > 0) {
      queue.sort((a, b) => a.priority - b.priority);
      const entry = queue.shift();
      if (entry.state !== 'queued') continue;
      startLoad(entry);
    }
  }

  function enqueue(entry, priority) {
    if (disposed || !entry.url) return;
    if (entry.state === 'queued') {
      entry.priority = Math.min(entry.priority, priority);
      return;
    }
    if (entry.state !== 'idle') return;
    entry.state = 'queued';
    entry.priority = priority;
    queue.push(entry);
  }

  function startLoad(entry) {
    entry.state = 'loading';
    inFlight++;

    loader.load(
      entry.url,
      (texture) => {
        inFlight = Math.max(0, inFlight - 1);
        if (disposed) {
          texture.dispose();
          return;
        }
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = 2; // faster upload on mobile GPUs while still crisp
        texture.generateMipmaps = true;
        loadedTextures.add(texture);

        const mat = entry.mesh.material;
        if (mat) {
          mat.map = texture;
          mat.color.setHex(0xffffff);
          mat.needsUpdate = true;
        }

        // Defer tiny blur canvas draw off the immediate frame callback to avoid hitching
        if (entry.blurMesh && texture.image) {
          const img = texture.image;
          setTimeout(() => {
            if (disposed) return;
            try {
              const blurTex = createBlurredTextureFromImage(img);
              loadedTextures.add(blurTex);
              entry.blurMesh.material.map = blurTex;
              entry.blurMesh.material.color.setHex(0xffffff);
              entry.blurMesh.material.needsUpdate = true;
              entry.blurMesh.visible = entry.currentBlurOpacity > 0.015;
            } catch {
              entry.blurMesh.visible = false;
            }
          }, 0);
        }

        entry.state = 'loaded';
        pumpQueue();
      },
      undefined,
      () => {
        inFlight = Math.max(0, inFlight - 1);
        entry.state = 'error';
        pumpQueue();
      }
    );
  }

  /**
   * Queue nearby photos within `radius` meters of `cameraPos`, prioritizing closest first.
   */
  function update(cameraPos, radius = 34) {
    if (disposed) return;
    const rSq = radius * radius;
    for (const entry of entries) {
      if (entry.state !== 'idle' && entry.state !== 'queued') continue;
      entry.mesh.getWorldPosition(worldPos);
      const dSq = worldPos.distanceToSquared(cameraPos);
      if (dSq <= rSq) {
        enqueue(entry, dSq);
      }
    }
    pumpQueue();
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
      entry.blurMesh.visible = Boolean(entry.blurMesh.material.map) && entry.currentBlurOpacity > 0.015;
    }
  }

  /**
   * Prioritized preload of the closest N photos right on museum entry.
   */
  function preloadNearest(cameraPos, count = 6) {
    if (disposed) return;
    const ranked = entries
      .filter((e) => e.state === 'idle' || e.state === 'queued')
      .map((e) => {
        e.mesh.getWorldPosition(worldPos);
        return { entry: e, dSq: worldPos.distanceToSquared(cameraPos) };
      })
      .sort((a, b) => a.dSq - b.dSq)
      .slice(0, count);

    for (const { entry, dSq } of ranked) enqueue(entry, dSq);
    pumpQueue();
  }

  function dispose() {
    disposed = true;
    queue.length = 0;
    for (const tex of loadedTextures) {
      tex.dispose();
    }
    loadedTextures.clear();
    entries.length = 0;
  }

  return { register, update, updateBlurState, preloadNearest, dispose };
}
