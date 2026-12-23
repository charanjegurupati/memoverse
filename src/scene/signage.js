import * as THREE from 'three';

/**
 * Shared luxury museum signage helpers (high-contrast espresso & gold plaques,
 * section banners, and crisp engraved frame placards).
 */

function wrapCanvasText(ctx, text, maxWidth) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let current = '';
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/**
 * Render an engraved architectural plaque texture.
 */
export function createPlaqueTexture(lines, opts = {}) {
  const {
    width = 2048,
    height = 512,
    bg = '#241a12',
    borderColor = '#d9b35b',
    drawBorder = true,
  } = opts;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  if (bg === 'transparent') {
    ctx.clearRect(0, 0, width, height);
  } else {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);
  }

  if (drawBorder) {
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 8;
    ctx.strokeRect(20, 20, width - 40, height - 40);
    ctx.strokeStyle = 'rgba(217, 179, 91, 0.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(36, 36, width - 72, height - 72);
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (const line of lines) {
    ctx.font = line.font || '600 64px Georgia, serif';
    ctx.fillStyle = line.color || '#f8e6b8';
    if (line.letterSpacing && 'letterSpacing' in ctx) {
      ctx.letterSpacing = line.letterSpacing;
    }
    ctx.fillText(line.text, width / 2, line.y);
    if ('letterSpacing' in ctx) {
      ctx.letterSpacing = '0px';
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/**
 * Create a gold-framed architectural wall plaque.
 * Defaults to a rich matte finish with subtle self-illumination suited for dark-background plaques.
 */
export function createFramedPlaque(mats, texture, width, height, backingColor = 0xffffff, glow = 0.42) {
  const group = new THREE.Group();

  const backing = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.18, height + 0.18, 0.06),
    mats.goldMat
  );
  backing.castShadow = true;
  group.add(backing);

  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshStandardMaterial({
      color: backingColor,
      map: texture,
      roughness: 0.88,
      metalness: 0.0,
      envMapIntensity: 0.12,
      emissive: glow > 0 ? 0xffecc4 : 0x000000,
      emissiveMap: glow > 0 ? texture : null,
      emissiveIntensity: glow,
    })
  );
  face.position.z = 0.034;
  group.add(face);

  return group;
}

/**
 * Create a high-contrast section banner plaque for gallery room entrances.
 */
export function createSectionBanner(mats, section, partIndex = 0, totalParts = 1) {
  const kicker = section.roman
    ? `CHAPTER ${section.roman}${totalParts > 1 ? `  ·  GALLERY ${partIndex + 1} OF ${totalParts}` : ''}`
    : totalParts > 1
      ? `GALLERY ${partIndex + 1} OF ${totalParts}`
      : 'LIFE JOURNEY';

  const tex = createPlaqueTexture(
    [
      {
        text: kicker,
        font: '600 34px "Inter", Arial, sans-serif',
        color: '#e6c26e',
        y: 84,
        letterSpacing: '5px',
      },
      {
        text: section.title,
        font: '600 72px "Cormorant Garamond", Georgia, serif',
        color: '#fff4da',
        y: 168,
      },
      {
        text: section.subtitle || '',
        font: 'italic 500 38px "Cormorant Garamond", Georgia, serif',
        color: '#e4d3b6',
        y: 242,
      },
    ],
    {
      width: 1536,
      height: 308,
      bg: '#231911',
      borderColor: '#d9b35b',
    }
  );

  return createFramedPlaque(mats, tex, 4.4, 0.88, 0xffffff, 0.45);
}

/**
 * Create a crisp engraved dark-espresso & gold museum placard mounted underneath a photo frame.
 */
export function createFramePlacard(mats, { title, metaLine }) {
  const width = 560;
  const height = metaLine ? 140 : 104;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  // Rich dark espresso enamel placard face for effortless contrast on bright ivory walls
  ctx.fillStyle = '#231911';
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = '#d9b35b';
  ctx.lineWidth = 5;
  ctx.strokeRect(7, 7, width - 14, height - 14);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const cleanTitle = (title || '').trim();
  const titleLines = wrapCanvasText(ctx, cleanTitle || 'Untitled Memory', width - 52).slice(0, 2);
  ctx.font = '600 32px "Cormorant Garamond", Georgia, serif';
  ctx.fillStyle = '#fff4da';

  if (metaLine) {
    const startY = titleLines.length > 1 ? 38 : 48;
    titleLines.forEach((line, i) => ctx.fillText(line, width / 2, startY + i * 32));
    ctx.font = '500 22px "Inter", Arial, sans-serif';
    ctx.fillStyle = '#e8c46e';
    ctx.fillText(metaLine, width / 2, height - 28);
  } else {
    const startY = titleLines.length > 1 ? height / 2 - 16 : height / 2;
    titleLines.forEach((line, i) => ctx.fillText(line, width / 2, startY + i * 32));
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;

  const placardW = 1.15;
  const placardH = metaLine ? 0.29 : 0.22;

  const group = new THREE.Group();
  const plate = new THREE.Mesh(
    new THREE.BoxGeometry(placardW + 0.04, placardH + 0.04, 0.025),
    mats ? mats.goldMat : new THREE.MeshStandardMaterial({ color: 0xc9a54e, metalness: 0.85, roughness: 0.3 })
  );
  group.add(plate);

  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(placardW, placardH),
    new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.86,
      metalness: 0.0,
      envMapIntensity: 0.12,
      emissive: 0xffecc4,
      emissiveMap: tex,
      emissiveIntensity: 0.35,
    })
  );
  face.position.z = 0.015;
  group.add(face);

  return group;
}
