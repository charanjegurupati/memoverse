import * as THREE from 'three';

/**
 * Distinct warm, cozy, intimate procedural textures for "Our Personal Memories" room.
 * Rich walnut herringbone parquet flooring, warm champagne-amber silk walls, and a plush rug.
 */

function randGen(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildHerringboneParquetTexture(seed = 202) {
  const size = 512;
  const rand = randGen(seed);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#3b2416';
  ctx.fillRect(0, 0, size, size);

  const plankW = 64;
  const plankH = 16;
  const palette = ['#4d311f', '#5a3a25', '#422918', '#634029', '#3d2617', '#533521'];

  for (let y = -size; y < size * 2; y += plankH) {
    const rowIdx = Math.floor((y + size) / plankH);
    const offset = (rowIdx % 2) * (plankW / 2);
    for (let x = -size; x < size * 2; x += plankW) {
      const col = palette[Math.floor(rand() * palette.length)];
      ctx.fillStyle = col;
      ctx.fillRect(x + offset + 1, y + 1, plankW - 2, plankH - 2);

      // Subtle warm wood grain line
      ctx.strokeStyle = 'rgba(22, 11, 5, 0.25)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x + offset + 2, y + plankH * (0.3 + rand() * 0.4));
      ctx.lineTo(x + offset + plankW - 2, y + plankH * (0.3 + rand() * 0.4));
      ctx.stroke();

      // Subtle satin highlight
      if (rand() > 0.55) {
        ctx.fillStyle = 'rgba(215, 168, 102, 0.05)';
        ctx.fillRect(x + offset + 1, y + 1, plankW - 2, 4);
      }
    }
  }

  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 4;
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

function buildWarmSilkWallTexture(seed = 303) {
  const size = 512;
  const rand = randGen(seed);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Deep cozy champagne-espresso-amber base
  const g = ctx.createLinearGradient(0, 0, 0, size);
  g.addColorStop(0, '#4f3b2b');
  g.addColorStop(0.5, '#5b4532');
  g.addColorStop(1, '#3d2c20');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  // Subtle vertical silk threads
  for (let i = 0; i < 220; i++) {
    const x = rand() * size;
    ctx.strokeStyle = i % 2 === 0
      ? 'rgba(235, 198, 134, 0.045)'
      : 'rgba(28, 18, 10, 0.06)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, size);
    ctx.stroke();
  }

  // Soft golden damask diamond lattice
  ctx.strokeStyle = 'rgba(208, 168, 92, 0.075)';
  ctx.lineWidth = 1.5;
  const step = 64;
  for (let y = 0; y < size + step; y += step) {
    for (let x = 0; x < size + step; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, y - 22);
      ctx.lineTo(x + 22, y);
      ctx.lineTo(x, y + 22);
      ctx.lineTo(x - 22, y);
      ctx.closePath();
      ctx.stroke();
    }
  }

  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 2);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

function buildWovenRugTexture() {
  const w = 1024;
  const h = 640;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // Rich warm burgundy-umber woven base
  ctx.fillStyle = '#4a2320';
  ctx.fillRect(0, 0, w, h);

  // Double gold border motif
  ctx.strokeStyle = '#c9a04c';
  ctx.lineWidth = 18;
  ctx.strokeRect(26, 26, w - 52, h - 52);

  ctx.strokeStyle = '#f0d89e';
  ctx.lineWidth = 4;
  ctx.strokeRect(52, 52, w - 104, h - 104);

  ctx.strokeStyle = 'rgba(201, 160, 76, 0.55)';
  ctx.lineWidth = 3;
  ctx.strokeRect(76, 76, w - 152, h - 152);

  // Soft center medallion
  const cx = w / 2;
  const cy = h / 2;
  ctx.strokeStyle = 'rgba(232, 198, 122, 0.35)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 110);
  ctx.lineTo(cx + 180, cy);
  ctx.lineTo(cx, cy + 110);
  ctx.lineTo(cx - 180, cy);
  ctx.closePath();
  ctx.stroke();

  const map = new THREE.CanvasTexture(canvas);
  map.anisotropy = 4;
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

export function createFriendshipMaterials() {
  const textures = [];
  const materials = [];
  const trackT = (t) => { textures.push(t); return t; };
  const trackM = (m) => { materials.push(m); return m; };

  const parquetMap = trackT(buildHerringboneParquetTexture(202));
  const silkWallMap = trackT(buildWarmSilkWallTexture(303));
  const rugMap = trackT(buildWovenRugTexture());

  const wallMat = trackM(new THREE.MeshStandardMaterial({
    map: silkWallMap,
    roughness: 0.78,
    metalness: 0.08,
  }));

  const wainscotMat = trackM(new THREE.MeshStandardMaterial({
    color: 0x332115,
    roughness: 0.5,
    metalness: 0.08,
  }));

  const floorMatFactory = (width, depth) => {
    const map = parquetMap.clone();
    map.needsUpdate = true;
    map.repeat.set(Math.max(2, width / 2.8), Math.max(2, depth / 2.8));
    trackT(map);
    return trackM(new THREE.MeshStandardMaterial({
      map,
      roughness: 0.36,
      metalness: 0.08,
      envMapIntensity: 0.75,
      side: THREE.DoubleSide,
    }));
  };

  const ceilingMat = trackM(new THREE.MeshStandardMaterial({
    color: 0x3a2a1e,
    roughness: 0.9,
    side: THREE.DoubleSide,
  }));

  const rugMat = trackM(new THREE.MeshStandardMaterial({
    map: rugMap,
    roughness: 0.94,
    metalness: 0.02,
  }));

  const goldMat = trackM(new THREE.MeshStandardMaterial({
    color: 0xd9b35b,
    roughness: 0.24,
    metalness: 0.9,
    envMapIntensity: 1.45,
  }));

  const fairyBulbMat = trackM(new THREE.MeshStandardMaterial({
    color: 0xfff0c8,
    emissive: 0xffc86b,
    emissiveIntensity: 2.2,
    roughness: 0.15,
  }));

  const darkVelvetMat = trackM(new THREE.MeshStandardMaterial({
    color: 0x2a1816,
    roughness: 0.9,
  }));

  return {
    wallMat,
    wainscotMat,
    ceilingMat,
    rugMat,
    goldMat,
    fairyBulbMat,
    darkVelvetMat,
    floorMatFactory,
    dispose() {
      textures.forEach((t) => t.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
