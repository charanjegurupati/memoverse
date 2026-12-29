import * as THREE from 'three';

/**
 * Procedural luxury texture & shared material generator.
 * Tracks created resources so they can be cleanly disposed on museum rebuild.
 */

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

/**
 * Warm cream / ivory Venetian plaster wall texture.
 */
function buildPlasterTextures(baseHex = '#f5efe4', tintHex = '#e9dfd0', seed = 11) {
  const size = 512;
  const rand = mulberry32(seed);

  const colorCanvas = createCanvas(size, size);
  const ctx = colorCanvas.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  // Soft cloudy trowel strokes for subtle luxury plaster depth
  for (let i = 0; i < 240; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 30 + rand() * 90;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const alpha = 0.02 + rand() * 0.04;
    g.addColorStop(0, i % 2 === 0 ? `rgba(255,252,246,${alpha})` : `rgba(196,178,150,${alpha})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Faint vertical luminance variation
  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, 'rgba(255,250,240,0.08)');
  grad.addColorStop(0.5, 'rgba(0,0,0,0)');
  grad.addColorStop(1, tintHex + '22');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle roughness map
  const roughCanvas = createCanvas(size, size);
  const rctx = roughCanvas.getContext('2d');
  rctx.fillStyle = '#cfcfcf';
  rctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 120; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 20 + rand() * 70;
    const v = 185 + Math.floor(rand() * 55);
    const g = rctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${v},${v},${v},0.22)`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    rctx.fillStyle = g;
    rctx.beginPath();
    rctx.arc(x, y, r, 0, Math.PI * 2);
    rctx.fill();
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 1.5);
  map.colorSpace = THREE.SRGBColorSpace;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(2, 1.5);

  return { map, roughnessMap };
}

/**
 * Polished Calacatta cream & gold-veined marble tile floor texture.
 */
function buildMarbleFloorTextures(opts = {}) {
  const {
    base = '#f1ebe0',
    veinDark = 'rgba(138, 124, 108, 0.22)',
    veinGold = 'rgba(196, 158, 86, 0.20)',
    grout = 'rgba(165, 148, 124, 0.38)',
    tiles = 2,
    seed = 42,
    roughBase = '#343434',
  } = opts;

  const size = 1024;
  const rand = mulberry32(seed);

  const colorCanvas = createCanvas(size, size);
  const ctx = colorCanvas.getContext('2d');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  const tileSize = size / tiles;

  // Per-tile tonal warmth variation
  for (let ty = 0; ty < tiles; ty++) {
    for (let tx = 0; tx < tiles; tx++) {
      const shade = (rand() - 0.5) * 10;
      ctx.fillStyle = shade > 0 ? `rgba(255,252,245,${shade / 100})` : `rgba(170,152,128,${-shade / 100})`;
      ctx.fillRect(tx * tileSize, ty * tileSize, tileSize, tileSize);

      // Clip veins to tile for authentic cut-slab appearance
      ctx.save();
      ctx.beginPath();
      ctx.rect(tx * tileSize, ty * tileSize, tileSize, tileSize);
      ctx.clip();

      const drawVein = (color, lineWidth, amplitude) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = lineWidth;
        ctx.lineCap = 'round';
        ctx.beginPath();
        let vx = tx * tileSize + rand() * tileSize * 0.3 - tileSize * 0.1;
        let vy = ty * tileSize + rand() * tileSize;
        ctx.moveTo(vx, vy);
        const steps = 10;
        for (let s = 1; s <= steps; s++) {
          vx += (tileSize * 1.2) / steps;
          vy += (rand() - 0.45) * amplitude;
          ctx.lineTo(vx, vy);
        }
        ctx.stroke();
      };

      const veinCount = 5 + Math.floor(rand() * 4);
      for (let v = 0; v < veinCount; v++) {
        drawVein(veinDark, 1 + rand() * 3.5, 42 + rand() * 30);
        if (rand() > 0.45) {
          drawVein(veinGold, 0.8 + rand() * 1.8, 36 + rand() * 24);
        }
      }

      // Soft cloudy mineral patches
      for (let p = 0; p < 5; p++) {
        const px = tx * tileSize + rand() * tileSize;
        const py = ty * tileSize + rand() * tileSize;
        const pr = 40 + rand() * 120;
        const g = ctx.createRadialGradient(px, py, 0, px, py, pr);
        g.addColorStop(0, 'rgba(205, 194, 178, 0.14)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  // Hairline grout lines + delicate inner bevel
  ctx.strokeStyle = grout;
  ctx.lineWidth = 3;
  for (let i = 0; i <= tiles; i++) {
    const pos = i * tileSize;
    ctx.beginPath();
    ctx.moveTo(pos, 0);
    ctx.lineTo(pos, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, pos);
    ctx.lineTo(size, pos);
    ctx.stroke();
  }

  // Subtle gold diamond accent at tile corners
  ctx.fillStyle = 'rgba(198, 162, 86, 0.55)';
  const dSize = 11;
  for (let ty = 1; ty < tiles; ty++) {
    for (let tx = 1; tx < tiles; tx++) {
      const cx = tx * tileSize;
      const cy = ty * tileSize;
      ctx.beginPath();
      ctx.moveTo(cx, cy - dSize);
      ctx.lineTo(cx + dSize, cy);
      ctx.lineTo(cx, cy + dSize);
      ctx.lineTo(cx - dSize, cy);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Roughness map (polished slabs, matte grout)
  const roughCanvas = createCanvas(size, size);
  const rctx = roughCanvas.getContext('2d');
  rctx.fillStyle = roughBase;
  rctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 60; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 40 + rand() * 140;
    const g = rctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(95,95,95,0.22)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    rctx.fillStyle = g;
    rctx.beginPath();
    rctx.arc(x, y, r, 0, Math.PI * 2);
    rctx.fill();
  }
  rctx.strokeStyle = '#c8c8c8';
  rctx.lineWidth = 4;
  for (let i = 0; i <= tiles; i++) {
    const pos = i * tileSize;
    rctx.beginPath();
    rctx.moveTo(pos, 0);
    rctx.lineTo(pos, size);
    rctx.stroke();
    rctx.beginPath();
    rctx.moveTo(0, pos);
    rctx.lineTo(size, pos);
    rctx.stroke();
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 4;
  map.colorSpace = THREE.SRGBColorSpace;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = 4;

  return { map, roughnessMap };
}

/**
 * Rich dark walnut wood texture for frames, benches, and accents.
 */
function buildWoodTexture(base = '#3e2b1d', grain = 'rgba(22, 13, 8, 0.36)', seed = 77) {
  const w = 512;
  const h = 256;
  const rand = mulberry32(seed);
  const canvas = createCanvas(w, h);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 140; i++) {
    ctx.strokeStyle = i % 5 === 0 ? 'rgba(110, 78, 52, 0.18)' : grain;
    ctx.lineWidth = 1 + rand() * 2.5;
    const y0 = rand() * h;
    ctx.beginPath();
    ctx.moveTo(0, y0);
    for (let x = 0; x <= w; x += 32) {
      ctx.lineTo(x, y0 + Math.sin(x * 0.015 + i) * (2 + rand() * 3));
    }
    ctx.stroke();
  }

  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

/**
 * Soft alabaster ceiling texture with subtle warm tone.
 */
function buildCeilingTexture(base = '#fbf7f0') {
  const size = 256;
  const rand = mulberry32(99);
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 60; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 20 + rand() * 60;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(224,212,195,0.12)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

/**
 * Create a scoped library of luxury materials for a museum build.
 * Call `dispose()` on the returned object when rebuilding or tearing down.
 */
export function createMaterialLibrary() {
  const textures = [];
  const materials = [];

  const trackTex = (t) => { textures.push(t); return t; };
  const trackMat = (m) => { materials.push(m); return m; };

  const plaster = buildPlasterTextures('#cbbaa1', '#b49f83', 11);
  trackTex(plaster.map);
  trackTex(plaster.roughnessMap);

  const marble = buildMarbleFloorTextures({ base: '#ddd2c0', seed: 42, tiles: 2 });
  trackTex(marble.map);
  trackTex(marble.roughnessMap);

  const wood = buildWoodTexture('#3a2719', 'rgba(18, 10, 5, 0.35)', 77);
  trackTex(wood);

  const ceilingTex = buildCeilingTexture('#e3d9c8');
  trackTex(ceilingTex);

  const wallMat = trackMat(new THREE.MeshStandardMaterial({
    map: plaster.map,
    roughnessMap: plaster.roughnessMap,
    color: 0xf4ece0,
    roughness: 0.94,
    metalness: 0.01,
    envMapIntensity: 0.45,
  }));

  const wainscotMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xb7a58b,
    roughness: 0.78,
    metalness: 0.02,
    envMapIntensity: 0.4,
  }));

  const trimCreamMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xdccfb9,
    roughness: 0.65,
    metalness: 0.03,
    envMapIntensity: 0.5,
  }));

  const marbleMatBase = {
    map: marble.map,
    roughnessMap: marble.roughnessMap,
    color: 0xffffff,
    roughness: 0.36,
    metalness: 0.08,
    envMapIntensity: 0.85,
    side: THREE.DoubleSide,
  };

  // Factory for floor material with per-room repeat scaling
  const createFloorMaterial = (width, depth) => {
    const map = marble.map.clone();
    map.needsUpdate = true;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(Math.max(1, width / 4.4), Math.max(1, depth / 4.4));
    trackTex(map);

    const roughnessMap = marble.roughnessMap.clone();
    roughnessMap.needsUpdate = true;
    roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
    roughnessMap.repeat.set(Math.max(1, width / 4.4), Math.max(1, depth / 4.4));
    trackTex(roughnessMap);

    return trackMat(new THREE.MeshStandardMaterial({
      ...marbleMatBase,
      map,
      roughnessMap,
    }));
  };

  const ceilingMat = trackMat(new THREE.MeshStandardMaterial({
    map: ceilingTex,
    color: 0xffffff,
    roughness: 0.94,
    metalness: 0.0,
    side: THREE.DoubleSide,
  }));

  const goldMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xc9a54e,
    roughness: 0.28,
    metalness: 0.88,
    envMapIntensity: 1.3,
  }));

  const brassMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xb08a3e,
    roughness: 0.34,
    metalness: 0.85,
    envMapIntensity: 1.2,
  }));

  const darkMarbleMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0x2c241d,
    roughness: 0.32,
    metalness: 0.14,
    envMapIntensity: 0.9,
  }));

  const walnutMat = trackMat(new THREE.MeshStandardMaterial({
    map: wood,
    color: 0xffffff,
    roughness: 0.48,
    metalness: 0.06,
  }));

  const velvetCreamMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xe6dac4,
    roughness: 0.92,
    metalness: 0.0,
  }));

  const runnerMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xcab798,
    roughness: 0.35,
    metalness: 0.08,
    envMapIntensity: 0.75,
  }));

  // Glossy specular crystal material WITHOUT transmission (transmission forces
  // Three.js to render the entire scene twice every frame, tanking mobile FPS).
  const crystalMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xfff9ee,
    roughness: 0.05,
    metalness: 0.42,
    transparent: true,
    opacity: 0.78,
    envMapIntensity: 2.3,
  }));

  const bulbMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xfff4d6,
    emissive: 0xffd58a,
    emissiveIntensity: 1.65,
    roughness: 0.2,
  }));

  const downlightGlowMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xfff8e6,
    emissive: 0xffe4b0,
    emissiveIntensity: 1.3,
    roughness: 0.25,
  }));

  const pillarMarbleMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xf4ede0,
    roughness: 0.32,
    metalness: 0.06,
    envMapIntensity: 0.9,
  }));

  return {
    wallMat,
    wainscotMat,
    trimCreamMat,
    ceilingMat,
    goldMat,
    brassMat,
    darkMarbleMat,
    walnutMat,
    velvetCreamMat,
    runnerMat,
    crystalMat,
    bulbMat,
    downlightGlowMat,
    pillarMarbleMat,
    createFloorMaterial,
    dispose() {
      textures.forEach((t) => t.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
