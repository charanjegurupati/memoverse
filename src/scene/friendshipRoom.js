import * as THREE from 'three';
import { createChandelier, createLuxuryBench, createWallSconce, createPictureLight } from './decor.js';
import { createPlaqueTexture, createFramedPlaque, createFramePlacard } from './signage.js';
import { createFriendshipMaterials } from './friendshipTextures.js';
import { formatPhotoDateAge } from '../data/sections.js';

const WALL_THICKNESS = 0.24;

function wrapTextLines(ctx, text, maxWidth) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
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
 * Create a special ornate double-gold photo frame for "Our Personal Memories".
 */
function createOrnateGoldFrame(fMats, { textureUrl, photoWidth = 1200, photoHeight = 900, maxW = 3.2, maxH = 2.4, photoMeta = null, viewIndex = null, lazyLoader = null, roomIndex = 0 }) {
  const group = new THREE.Group();
  const safeW = photoWidth || 1200;
  const safeH = photoHeight || 900;
  const aspect = safeW / safeH;

  let w, h;
  if (aspect > maxW / maxH) {
    w = maxW;
    h = maxW / aspect;
  } else {
    h = maxH;
    w = maxH * aspect;
  }

  const photoMat = lazyLoader
    ? new THREE.MeshStandardMaterial({ color: 0xe6d6bc, roughness: 0.45, metalness: 0.03 })
    : (() => {
        const texture = new THREE.TextureLoader().load(textureUrl);
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = 4;
        return new THREE.MeshStandardMaterial({ map: texture, roughness: 0.42, metalness: 0.03 });
      })();

  const photoMesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), photoMat);
  photoMesh.position.z = 0.06;
  photoMesh.userData.isPhoto = true;
  photoMesh.userData.roomIndex = roomIndex;
  if (photoMeta) photoMesh.userData.photoMeta = photoMeta;
  if (viewIndex !== null) photoMesh.userData.viewIndex = viewIndex;
  photoMesh.userData.textureUrl = textureUrl;
  group.add(photoMesh);

  if (lazyLoader) {
    const blurMat = new THREE.MeshBasicMaterial({
      color: 0xe6d6bc,
      transparent: true,
      opacity: 1,
      depthWrite: false,
    });
    const blurMesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), blurMat);
    blurMesh.position.z = 0.064;
    blurMesh.visible = false;
    group.add(blurMesh);

    lazyLoader.register(photoMesh, textureUrl, { blurMesh, roomIndex });
  }

  // Warm cream linen mat
  const matW = w + 0.22;
  const matH = h + 0.22;
  const mat = new THREE.Mesh(
    new THREE.PlaneGeometry(matW, matH),
    new THREE.MeshStandardMaterial({ color: 0xfbf2e2, roughness: 0.9 })
  );
  mat.position.z = 0.052;
  group.add(mat);

  // Ornate wide brushed-gold outer frame backing
  const frameW = matW + 0.28;
  const frameH = matH + 0.28;
  const backing = new THREE.Mesh(new THREE.BoxGeometry(frameW, frameH, 0.09), fMats.goldMat);
  backing.castShadow = true;
  group.add(backing);

  // Inner raised step border
  const stepMat = new THREE.MeshStandardMaterial({ color: 0xb08434, metalness: 0.85, roughness: 0.3 });
  const innerT = 0.04;
  const top = new THREE.Mesh(new THREE.BoxGeometry(matW + innerT * 2, innerT, 0.11), stepMat);
  top.position.set(0, matH / 2 + innerT / 2, 0.01);
  group.add(top);
  const bot = top.clone();
  bot.position.y = -(matH / 2 + innerT / 2);
  group.add(bot);
  const left = new THREE.Mesh(new THREE.BoxGeometry(innerT, matH, 0.11), stepMat);
  left.position.set(-(matW / 2 + innerT / 2), 0, 0.01);
  group.add(left);
  const right = left.clone();
  right.position.x = matW / 2 + innerT / 2;
  group.add(right);

  // Subtle brass picture light bar
  const picLight = createPictureLight(
    { goldMat: fMats.goldMat, brassMat: fMats.goldMat, bulbMat: fMats.fairyBulbMat },
    Math.min(w * 0.65, 1.3)
  );
  picLight.position.set(0, frameH / 2 + 0.22, -0.01);
  group.add(picLight);

  if (photoMeta) {
    const title = (photoMeta.caption || '').trim();
    const metaLine = formatPhotoDateAge(photoMeta);
    if (title || metaLine) {
      const placard = createFramePlacard(
        { goldMat: fMats.goldMat },
        { title: title || metaLine, metaLine: title ? metaLine : '' }
      );
      placard.position.set(0, -frameH / 2 - 0.24, 0.02);
      group.add(placard);
    }
  }

  return group;
}

/**
 * Create warm draped fairy string lights across the friendship room ceiling.
 */
function createFairyGarlands(fMats, width, depth, height) {
  const group = new THREE.Group();
  const strandCount = Math.max(5, Math.min(13, Math.round(depth / 2.6)));
  const bulbsPerStrand = Math.max(9, Math.min(15, Math.round(width / 1.1)));

  for (let s = 0; s < strandCount; s++) {
    const z = -depth / 2 + 1.4 + (s / (strandCount - 1)) * (depth - 2.8);
    const pts = [];
    for (let b = 0; b < bulbsPerStrand; b++) {
      const t = b / (bulbsPerStrand - 1);
      const x = -width / 2 + 0.6 + t * (width - 1.2);
      const sag = Math.sin(t * Math.PI) * 0.55;
      const y = height - 0.28 - sag;
      pts.push(new THREE.Vector3(x, y, z));

      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), fMats.fairyBulbMat);
      bulb.position.set(x, y - 0.05, z);
      group.add(bulb);
    }

    const curve = new THREE.CatmullRomCurve3(pts);
    const wire = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 24, 0.009, 4, false),
      fMats.goldMat
    );
    group.add(wire);
  }

  return group;
}

/**
 * Create the monumental golden-illuminated Final Emotional Message wall display.
 */
function createFinaleDisplay(fMats, settings, width, height) {
  const group = new THREE.Group();

  const panelW = Math.min(width - 2.2, 8.8);
  const panelH = Math.min(height - 1.8, 4.9);

  // Soft animated golden halo glow behind the framed panel
  const haloCanvas = document.createElement('canvas');
  haloCanvas.width = 512;
  haloCanvas.height = 384;
  const hctx = haloCanvas.getContext('2d');
  const hg = hctx.createRadialGradient(256, 192, 40, 256, 192, 240);
  hg.addColorStop(0, 'rgba(255, 206, 112, 0.72)');
  hg.addColorStop(0.55, 'rgba(218, 165, 68, 0.25)');
  hg.addColorStop(1, 'rgba(0, 0, 0, 0)');
  hctx.fillStyle = hg;
  hctx.fillRect(0, 0, 512, 384);
  const haloTex = new THREE.CanvasTexture(haloCanvas);
  const haloMat = new THREE.MeshBasicMaterial({
    map: haloTex,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const haloMesh = new THREE.Mesh(new THREE.PlaneGeometry(panelW + 2.6, panelH + 2.0), haloMat);
  haloMesh.position.z = 0.02;
  haloMesh.userData.isFinaleGlow = true;
  group.add(haloMesh);

  // Rich brushed gold proscenium frame
  const outerFrame = new THREE.Mesh(new THREE.BoxGeometry(panelW + 0.34, panelH + 0.34, 0.14), fMats.goldMat);
  outerFrame.position.z = 0.07;
  group.add(outerFrame);

  // Render high-resolution emotional typography onto dark obsidian-champagne canvas
  const cw = 2048;
  const ch = 1140;
  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d');

  // Deep warm nocturnal backdrop with subtle golden radial warmth
  const bg = ctx.createRadialGradient(cw / 2, ch * 0.56, 60, cw / 2, ch * 0.5, cw * 0.62);
  bg.addColorStop(0, '#3a2819');
  bg.addColorStop(0.6, '#1e1510');
  bg.addColorStop(1, '#120c08');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, cw, ch);

  // Double hairline gold inner border
  ctx.strokeStyle = 'rgba(219, 180, 92, 0.75)';
  ctx.lineWidth = 6;
  ctx.strokeRect(42, 42, cw - 84, ch - 84);
  ctx.strokeStyle = 'rgba(219, 180, 92, 0.32)';
  ctx.lineWidth = 2;
  ctx.strokeRect(64, 64, cw - 128, ch - 128);

  // Decorative top diamond ornament
  ctx.strokeStyle = '#d9b35b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cw / 2 - 220, 140);
  ctx.lineTo(cw / 2 - 28, 140);
  ctx.moveTo(cw / 2 + 28, 140);
  ctx.lineTo(cw / 2 + 220, 140);
  ctx.stroke();

  ctx.fillStyle = '#e7c673';
  ctx.beginPath();
  ctx.moveTo(cw / 2, 126);
  ctx.lineTo(cw / 2 + 14, 140);
  ctx.lineTo(cw / 2, 154);
  ctx.lineTo(cw / 2 - 14, 140);
  ctx.closePath();
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Main message body
  const bodyText = settings.finalMessageBody ||
    'Our journey may take us to different places, and time may change many things, but one thing will always remain the same.';
  ctx.font = 'italic 400 54px "Cormorant Garamond", Georgia, serif';
  ctx.fillStyle = '#f7efe0';
  const bodyLines = wrapTextLines(ctx, bodyText, cw - 280);
  const bodyLineH = 74;
  let cursorY = 290;
  for (const line of bodyLines.slice(0, 4)) {
    ctx.fillText(line, cw / 2, cursorY);
    cursorY += bodyLineH;
  }

  // Prominent golden glowing final sentence
  const highlightText = settings.finalMessageHighlight || 'Our bond stays until our last breath.';
  const hlY = Math.max(cursorY + 75, 595);
  ctx.save();
  ctx.font = '600 84px "Cormorant Garamond", Georgia, serif';
  ctx.shadowColor = 'rgba(255, 204, 102, 0.9)';
  ctx.shadowBlur = 34;
  ctx.fillStyle = '#f7d782';
  const hlLines = wrapTextLines(ctx, highlightText, cw - 220);
  hlLines.slice(0, 2).forEach((line, idx) => {
    ctx.fillText(line, cw / 2, hlY + idx * 96);
  });
  ctx.restore();

  // Subtle divider line above birthday greeting
  const divY = Math.min(hlY + hlLines.slice(0, 2).length * 96 + 48, 860);
  ctx.strokeStyle = 'rgba(231, 198, 115, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cw / 2 - 260, divY);
  ctx.lineTo(cw / 2 + 260, divY);
  ctx.stroke();

  // Warm birthday greeting
  const greeting = settings.birthdayGreeting || 'Happy Birthday, My Friend ❤️';
  ctx.font = '500 72px "Cormorant Garamond", Georgia, serif';
  ctx.fillStyle = '#fff3d6';
  ctx.fillText(greeting, cw / 2, Math.min(divY + 108, 980));

  const faceTex = new THREE.CanvasTexture(canvas);
  faceTex.colorSpace = THREE.SRGBColorSpace;
  faceTex.anisotropy = 4;

  const faceMat = new THREE.MeshBasicMaterial({ map: faceTex });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(panelW, panelH), faceMat);
  face.position.z = 0.145;
  group.add(face);

  // Subtle glowing vertical curtain fairy lights flanking the display
  for (const side of [-1, 1]) {
    const lx = side * (panelW / 2 + 0.42);
    for (let i = 0; i < 8; i++) {
      const ly = -panelH / 2 + 0.25 + (i / 7) * (panelH - 0.5);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), fMats.fairyBulbMat);
      bulb.position.set(lx, ly, 0.12);
      group.add(bulb);
    }
  }

  // Dedicated warm golden spotlight wash in front of the display
  const wash = new THREE.PointLight(0xffcb78, 22, 16, 1.4);
  wash.position.set(0, 0.8, 2.2);
  group.add(wash);

  // Delicate rising golden stardust particles in front of the finale wall
  const pCount = 55;
  const pPositions = new Float32Array(pCount * 3);
  const pSpeeds = new Float32Array(pCount);
  for (let i = 0; i < pCount; i++) {
    pPositions[i * 3] = (Math.random() - 0.5) * (panelW + 1.4);
    pPositions[i * 3 + 1] = -panelH / 2 + Math.random() * panelH;
    pPositions[i * 3 + 2] = 0.35 + Math.random() * 1.4;
    pSpeeds[i] = 0.25 + Math.random() * 0.45;
  }
  const pGeom = new THREE.BufferGeometry();
  pGeom.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
  const pMat = new THREE.PointsMaterial({
    color: 0xffdc88,
    size: 0.068,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const embers = new THREE.Points(pGeom, pMat);
  embers.userData.isFinaleEmbers = true;
  embers.userData.speeds = pSpeeds;
  embers.userData.minY = -panelH / 2;
  embers.userData.maxY = panelH / 2 + 0.4;
  group.add(embers);

  return { group, haloMat, embers };
}

/**
 * Create a poetic editable friendship quote plaque.
 */
function createQuotePlaque(fMats, text) {
  const tex = createPlaqueTexture(
    [
      {
        text: `“${text}”`,
        font: 'italic 44px "Cormorant Garamond", Georgia, serif',
        color: '#f8ebd0',
        y: 128,
      },
    ],
    {
      width: 1280,
      height: 256,
      bg: '#2a1d14',
      borderColor: '#d9b35b',
    }
  );
  return createFramedPlaque({ goldMat: fMats.goldMat }, tex, 3.3, 0.66, 0xffffff, 0.52);
}

/**
 * Build the special "Our Personal Memories" room & Final Emotional Message display.
 */
export function createFriendshipRoom(roomDesc, friendshipPhotos, settings, sharedMats, viewItems, lazyLoader = null, roomIndex = 0) {
  const { width, depth, height, doorways = [], entryWall = 'north', farWall = 'south' } = roomDesc;
  const fMats = createFriendshipMaterials();
  const group = new THREE.Group();
  const colliders = [];
  const objectUrls = [];
  const photoMeshes = [];
  const glowMaterials = [];
  const emberSystems = [];
  const chandeliers = [];

  // Floor — rich dark walnut herringbone parquet
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), fMats.floorMatFactory(width, depth));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  // Cozy woven burgundy & gold centerpiece rug (scales nicely along the elongated hall)
  const isHallX = farWall === 'east' || farWall === 'west';
  const rug = new THREE.Mesh(
    new THREE.PlaneGeometry(isHallX ? width * 0.72 : width * 0.54, isHallX ? depth * 0.54 : depth * 0.72),
    fMats.rugMat
  );
  rug.rotation.x = -Math.PI / 2;
  rug.position.y = 0.016;
  rug.receiveShadow = true;
  group.add(rug);

  // Warm intimate ceiling
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), fMats.ceilingMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = height;
  group.add(ceiling);

  // Fairy string light garlands draped overhead
  group.add(createFairyGarlands(fMats, width, depth, height));

  // Build walls with doorway cutouts
  const wallDefs = [
    { name: 'north', axis: 'x', pos: [0, height / 2, -depth / 2], rot: [0, 0, 0], length: width },
    { name: 'south', axis: 'x', pos: [0, height / 2, depth / 2], rot: [0, Math.PI, 0], length: width },
    { name: 'east',  axis: 'z', pos: [width / 2, height / 2, 0], rot: [0, -Math.PI / 2, 0], length: depth },
    { name: 'west',  axis: 'z', pos: [-width / 2, height / 2, 0], rot: [0, Math.PI / 2, 0], length: depth },
  ];

  const sideWalls = [];

  for (const wallDef of wallDefs) {
    const wallDoorways = doorways.filter((d) => d.wall === wallDef.name);
    const segments = splitSimple(wallDef.length, wallDoorways);

    const isSharedEntry = wallDef.name === entryWall;
    const localThickness = isSharedEntry ? 0.1 : WALL_THICKNESS;
    const inwardShift = isSharedEntry
      ? new THREE.Vector3(0, 0, 1).applyEuler(new THREE.Euler(...wallDef.rot)).multiplyScalar(0.11)
      : new THREE.Vector3(0, 0, 0);

    for (const seg of segments) {
      if (seg.isDoorway) continue;
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(seg.width, height, localThickness), fMats.wallMat);
      mesh.receiveShadow = true;
      const offset = seg.center - wallDef.length / 2;
      if (wallDef.axis === 'x') {
        mesh.position.set(wallDef.pos[0] + offset, wallDef.pos[1], wallDef.pos[2]);
      } else {
        mesh.position.set(wallDef.pos[0], wallDef.pos[1], wallDef.pos[2] + offset);
      }
      mesh.position.add(inwardShift);
      mesh.rotation.set(...wallDef.rot);
      group.add(mesh);
      colliders.push(mesh);

      // Rich walnut wainscot lower panel + gold trim line
      const wainscot = new THREE.Mesh(
        new THREE.BoxGeometry(seg.width, 1.08, localThickness + 0.03),
        fMats.wainscotMat
      );
      wainscot.position.copy(mesh.position);
      wainscot.position.y = 0.54;
      wainscot.rotation.copy(mesh.rotation);
      group.add(wainscot);

      const goldLine = new THREE.Mesh(
        new THREE.BoxGeometry(seg.width, 0.036, localThickness + 0.06),
        fMats.goldMat
      );
      goldLine.position.copy(mesh.position);
      goldLine.position.y = 1.1;
      goldLine.rotation.copy(mesh.rotation);
      group.add(goldLine);

      const crownGold = new THREE.Mesh(
        new THREE.BoxGeometry(seg.width, 0.045, localThickness + 0.09),
        fMats.goldMat
      );
      crownGold.position.copy(mesh.position);
      crownGold.position.y = height - 0.14;
      crownGold.rotation.copy(mesh.rotation);
      group.add(crownGold);

      if (wallDef.name !== entryWall && wallDef.name !== farWall && seg.width >= 3.2) {
        sideWalls.push({ mesh, wall: wallDef.name, segWidth: seg.width });
      }
    }

    // Doorway header & ornate golden arch casing
    for (const dw of wallDoorways) {
      const topH = height - dw.height;
      const offset = dw.position - wallDef.length / 2;
      const cx = (wallDef.axis === 'x' ? wallDef.pos[0] + offset : wallDef.pos[0]) + inwardShift.x;
      const cz = (wallDef.axis === 'x' ? wallDef.pos[2] : wallDef.pos[2] + offset) + inwardShift.z;

      if (topH > 0) {
        const header = new THREE.Mesh(new THREE.BoxGeometry(dw.width, topH, localThickness), fMats.wallMat);
        header.position.set(cx, dw.height + topH / 2, cz);
        header.rotation.set(...wallDef.rot);
        group.add(header);
      }

      const casing = new THREE.Group();
      casing.position.set(cx, 0, cz);
      casing.rotation.set(...wallDef.rot);
      for (const side of [-1, 1]) {
        const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.18, dw.height + 0.2, localThickness + 0.08), fMats.goldMat);
        jamb.position.set(side * (dw.width / 2 + 0.07), (dw.height + 0.2) / 2, 0);
        casing.add(jamb);
      }
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(dw.width + 0.44, 0.22, localThickness + 0.1), fMats.goldMat);
      lintel.position.set(0, dw.height + 0.11, 0);
      casing.add(lintel);
      group.add(casing);
    }
  }

  // Interior room title banner above the entry doorway
  const entryTitle = createPlaqueTexture(
    [
      {
        text: settings.friendshipRoomTitle || 'Our Personal Memories',
        font: '500 72px "Cormorant Garamond", Georgia, serif',
        color: '#f8df9c',
        y: 122,
      },
      {
        text: settings.friendshipRoomSubtitle || 'The moments we will always carry',
        font: 'italic 40px "Cormorant Garamond", Georgia, serif',
        color: '#dfd0b8',
        y: 215,
      },
    ],
    {
      width: 1600,
      height: 300,
      bg: '#2c1e15',
      borderColor: '#d9b35b',
    }
  );
  const entryPlaque = createFramedPlaque({ goldMat: fMats.goldMat }, entryTitle, 4.8, 0.9, 0xffffff, 0.55);
  placeOnWall(entryPlaque, entryWall, width, depth, Math.min(height - 1.3, 5.05), 0.25, roomDesc.entryDoorOffset || 0);
  group.add(entryPlaque);

  // Place Friendship Photos along the side walls (leaving farWall exclusively for the Finale!)
  const quotes = (settings.friendshipCaptions && settings.friendshipCaptions.length > 0)
    ? settings.friendshipCaptions
    : [
        'The moments we will never forget.',
        'The memories that made us laugh.',
        'The crazy moments.',
        'The days that brought us closer.',
        'The memories we will always carry.',
      ];

  let photoIdx = 0;
  let quoteIdx = 0;

  // Dynamically distribute ALL friendship photos evenly down both unbroken side walls
  const totalSideWalls = Math.max(1, sideWalls.length);
  const perWallTarget = Math.max(
    Math.ceil(friendshipPhotos.length / totalSideWalls),
    3
  );

  for (let wIdx = 0; wIdx < sideWalls.length; wIdx++) {
    const sw = sideWalls[wIdx];
    const remainingPhotos = Math.max(0, friendshipPhotos.length - photoIdx);
    const wallsLeft = sideWalls.length - wIdx;
    const minSlotsForPhotos = wallsLeft > 0 ? Math.ceil(remainingPhotos / wallsLeft) : 0;
    const maxSlotsByWidth = Math.max(1, Math.floor((sw.segWidth - 2.6) / 2.5));
    const slots = Math.min(maxSlotsByWidth, Math.max(3, Math.min(perWallTarget, minSlotsForPhotos || 3)));

    const usableLen = Math.max(2.0, sw.segWidth - 3.6);
    const stepLen = slots > 1 ? usableLen / (slots - 1) : usableLen;
    const frameMaxW = slots === 1 ? 3.2 : Math.max(1.5, Math.min(2.35, stepLen - 0.65));
    const frameMaxH = 2.55;

    for (let s = 0; s < slots; s++) {
      const pos = sw.mesh.position.clone();
      const lateral = slots === 1 ? 0 : (-usableLen / 2 + s * stepLen);
      if (sw.wall === 'north' || sw.wall === 'south') {
        pos.x += lateral;
      } else {
        pos.z += lateral;
      }
      const normal = new THREE.Vector3(0, 0, 1).applyEuler(sw.mesh.rotation);

      if (photoIdx < friendshipPhotos.length) {
        const photo = friendshipPhotos[photoIdx];
        const url = photo.url || URL.createObjectURL(photo.blob);
        if (!photo.url) objectUrls.push(url);

        const viewIndex = viewItems.length;
        viewItems.push({ url, meta: { ...photo, collection: 'friendship' } });

        const frame = createOrnateGoldFrame(fMats, {
          textureUrl: url,
          photoWidth: photo.width,
          photoHeight: photo.height,
          maxW: frameMaxW,
          maxH: frameMaxH,
          photoMeta: { ...photo, collection: 'friendship' },
          viewIndex,
          lazyLoader,
          roomIndex,
        });
        frame.position.copy(pos);
        frame.position.y = 2.7;
        frame.rotation.copy(sw.mesh.rotation);
        frame.position.add(normal.clone().multiplyScalar(0.18));
        group.add(frame);

        frame.traverse((child) => {
          if (child.isMesh && child.userData?.isPhoto) photoMeshes.push(child);
        });

        // Space editable poetic friendship quote plaques elegantly above the gallery row
        const quoteStride = Math.max(1, Math.floor(slots / 3));
        if (quoteIdx < quotes.length && (s % quoteStride === 0 || s === Math.floor(slots / 2))) {
          const qp = createQuotePlaque(fMats, quotes[quoteIdx]);
          qp.position.copy(pos);
          qp.position.y = 4.9;
          qp.rotation.copy(sw.mesh.rotation);
          qp.position.add(normal.clone().multiplyScalar(0.17));
          group.add(qp);
          quoteIdx++;
        }

        photoIdx++;
      } else if (quoteIdx < quotes.length) {
        const qp = createQuotePlaque(fMats, quotes[quoteIdx]);
        qp.position.copy(pos);
        qp.position.y = 2.7;
        qp.rotation.copy(sw.mesh.rotation);
        qp.position.add(normal.clone().multiplyScalar(0.18));
        group.add(qp);
        quoteIdx++;
      }
    }
  }

  // Grand Illuminated Final Emotional Message Wall on farWall!
  const { group: finale, haloMat, embers } = createFinaleDisplay(
    fMats,
    settings,
    (farWall === 'east' || farWall === 'west') ? depth : width,
    height
  );
  placeOnWall(finale, farWall, width, depth, Math.min(height * 0.46, 3.15), 0.16);
  group.add(finale);
  glowMaterials.push(haloMat);
  emberSystems.push(embers);

  // Flanking sconces near the farWall finale
  for (const side of [-1, 1]) {
    const sc = createWallSconce({
      goldMat: fMats.goldMat,
      brassMat: fMats.goldMat,
      bulbMat: fMats.fairyBulbMat,
    });
    const distFromCenter = ((farWall === 'east' || farWall === 'west') ? depth : width) / 2 - 0.9;
    placeOnWall(sc, farWall, width, depth, 2.8, 0.15, side * distFromCenter);
    group.add(sc);
  }

  // Scale chandeliers, fill lights, and benches smoothly for long friendship halls
  const hallAxisX = farWall === 'east' || farWall === 'west';
  const hallLength = hallAxisX ? width : depth;
  const fixtureCount = hallLength >= 28 ? 3 : hallLength >= 18 ? 2 : 1;

  for (let i = 0; i < fixtureCount; i++) {
    const frac = fixtureCount === 1 ? 0 : (i / (fixtureCount - 1) - 0.5) * 0.6;
    const offset = frac * hallLength;

    const chandelier = createChandelier(
      {
        trimCreamMat: fMats.wainscotMat,
        goldMat: fMats.goldMat,
        brassMat: fMats.goldMat,
        crystalMat: sharedMats.crystalMat,
        bulbMat: fMats.fairyBulbMat,
      },
      { scale: 1.12, tiers: 2, addLight: true, lightIntensity: 26 }
    );
    chandelier.position.set(hallAxisX ? offset : 0, height, hallAxisX ? 0 : offset);
    group.add(chandelier);
    chandeliers.push(chandelier);

    const warmFill = new THREE.PointLight(0xffcb82, 16, 26, 1.5);
    warmFill.position.set(hallAxisX ? offset : 0, height - 1.5, hallAxisX ? 0 : offset);
    group.add(warmFill);
  }

  // Intimate velvet bench(es) along the central axis facing the final message display
  const benchOffsets = hallLength >= 22 ? [-hallLength * 0.14, hallLength * 0.24] : [hallLength * 0.16];
  for (const rawDist of benchOffsets) {
    const { group: bench, collider: benchCol } = createLuxuryBench(sharedMats, { length: 2.5, width: 0.72 });
    const signedDist = (farWall === 'north' || farWall === 'west') ? -rawDist : rawDist;
    bench.position.set(hallAxisX ? signedDist : 0, 0, hallAxisX ? 0 : signedDist);
    bench.rotation.y = hallAxisX ? Math.PI / 2 : 0;
    group.add(bench);
    colliders.push(benchCol);
  }

  group.position.set(roomDesc.position.x, 0, roomDesc.position.z);

  return {
    group,
    colliders,
    objectUrls,
    photoMeshes,
    chandeliers,
    glowMaterials,
    emberSystems,
    dispose: () => fMats.dispose(),
  };
}

function splitSimple(length, doorways) {
  if (!doorways.length) return [{ width: length, center: length / 2, isDoorway: false }];
  const sorted = [...doorways].sort((a, b) => (a.position - a.width / 2) - (b.position - b.width / 2));
  const segs = [];
  let cursor = 0;
  for (const dw of sorted) {
    const start = dw.position - dw.width / 2;
    const end = dw.position + dw.width / 2;
    if (start > cursor) segs.push({ width: start - cursor, center: cursor + (start - cursor) / 2, isDoorway: false });
    segs.push({ width: dw.width, center: dw.position, isDoorway: true });
    cursor = end;
  }
  if (cursor < length) segs.push({ width: length - cursor, center: cursor + (length - cursor) / 2, isDoorway: false });
  return segs;
}

function placeOnWall(obj, wall, width, depth, y, inset = 0.16, lateral = 0) {
  switch (wall) {
    case 'north':
      obj.position.set(lateral, y, -depth / 2 + inset);
      obj.rotation.y = 0;
      break;
    case 'south':
      obj.position.set(lateral, y, depth / 2 - inset);
      obj.rotation.y = Math.PI;
      break;
    case 'east':
      obj.position.set(width / 2 - inset, y, lateral);
      obj.rotation.y = -Math.PI / 2;
      break;
    case 'west':
      obj.position.set(-width / 2 + inset, y, lateral);
      obj.rotation.y = Math.PI / 2;
      break;
  }
}
