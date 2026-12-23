import * as THREE from 'three';
import { createRoom } from './room.js';
import { FOYER_WIDTH, FOYER_DEPTH, FOYER_HEIGHT } from './layout.js';
import { createPlaqueTexture, createFramedPlaque, createFramePlacard } from './signage.js';
import {
  createChandelier,
  createPillar,
  createLuxuryBench,
  createWallSconce,
  createPictureLight,
  createGoldenDustMotes,
} from './decor.js';

/**
 * Create a grand, museum-grade illuminated showcase for the 30th Dec birthday collage.
 * Uses a dark espresso velvet inner mat + stepped antique gold frame + pulsing halo +
 * dedicated spotlight + burgundy velvet rope stanchions so the portrait shines like a centerpiece.
 */
function createBirthdayHeroShowcase(mats, viewItems) {
  const group = new THREE.Group();
  const url = '/memories/hero/birthday-tribute.jpg';
  const imgW = 1075;
  const imgH = 879;
  const aspect = imgW / imgH;

  const photoW = 3.2;
  const photoH = photoW / aspect; // ~2.62m

  // Soft pulsing golden backlight halo
  const haloCanvas = document.createElement('canvas');
  haloCanvas.width = 512;
  haloCanvas.height = 440;
  const hctx = haloCanvas.getContext('2d');
  const hg = hctx.createRadialGradient(256, 220, 48, 256, 220, 235);
  hg.addColorStop(0, 'rgba(255, 212, 122, 0.72)');
  hg.addColorStop(0.55, 'rgba(208, 162, 68, 0.28)');
  hg.addColorStop(1, 'rgba(0, 0, 0, 0)');
  hctx.fillStyle = hg;
  hctx.fillRect(0, 0, 512, 440);
  const haloTex = new THREE.CanvasTexture(haloCanvas);
  const haloMat = new THREE.MeshBasicMaterial({
    map: haloTex,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const haloMesh = new THREE.Mesh(new THREE.PlaneGeometry(photoW + 2.2, photoH + 2.0), haloMat);
  haloMesh.position.z = 0.01;
  group.add(haloMesh);

  // Wide ornate brushed-gold outer frame backing
  const matW = photoW + 0.42;
  const matH = photoH + 0.42;
  const outerW = matW + 0.36;
  const outerH = matH + 0.36;

  const goldBacking = new THREE.Mesh(new THREE.BoxGeometry(outerW, outerH, 0.12), mats.goldMat);
  goldBacking.castShadow = true;
  group.add(goldBacking);

  // Rich dark espresso velvet inner mat (prevents bright collage edges blending into cream walls)
  const velvetMat = new THREE.MeshStandardMaterial({
    color: 0x201710,
    roughness: 0.92,
    metalness: 0.02,
  });
  const matPlane = new THREE.Mesh(new THREE.PlaneGeometry(matW, matH), velvetMat);
  matPlane.position.z = 0.064;
  group.add(matPlane);

  // Thin gleaming gold inner fillet tightly framing the artwork
  const lipT = 0.036;
  const lipD = 0.04;
  const lipTop = new THREE.Mesh(new THREE.BoxGeometry(photoW + lipT * 2, lipT, lipD), mats.goldMat);
  lipTop.position.set(0, photoH / 2 + lipT / 2, 0.072);
  group.add(lipTop);
  const lipBot = lipTop.clone();
  lipBot.position.y = -(photoH / 2 + lipT / 2);
  group.add(lipBot);
  const lipLeft = new THREE.Mesh(new THREE.BoxGeometry(lipT, photoH, lipD), mats.goldMat);
  lipLeft.position.set(-(photoW / 2 + lipT / 2), 0, 0.072);
  group.add(lipLeft);
  const lipRight = lipLeft.clone();
  lipRight.position.x = photoW / 2 + lipT / 2;
  group.add(lipRight);

  // Artwork texture (loaded eagerly since it is the foyer centerpiece)
  const texture = new THREE.TextureLoader().load(url);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;

  const meta = {
    id: 'hero-birthday-tribute',
    caption: '30th December — Birthday Tribute',
    description: 'Every smile, every moment, and every memory gathered into one frame. Happy Birthday, My Friend!',
    section: 'friendship',
    collection: 'friendship',
    name: 'birthday-tribute.jpg',
    width: imgW,
    height: imgH,
  };

  const viewIndex = viewItems ? viewItems.length : null;
  if (viewItems) {
    viewItems.push({ url, meta });
  }

  const photoMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(photoW, photoH),
    new THREE.MeshStandardMaterial({
      map: texture,
      color: 0xf7f2e8, // gentle museum warmth takes the harsh cyan glare off
      roughness: 0.42,
      metalness: 0.02,
      emissive: 0xffffff,
      emissiveMap: texture,
      emissiveIntensity: 0.08,
    })
  );
  photoMesh.position.z = 0.078;
  photoMesh.userData.isPhoto = true;
  photoMesh.userData.roomIndex = 0;
  photoMesh.userData.photoMeta = meta;
  if (viewIndex !== null) photoMesh.userData.viewIndex = viewIndex;
  photoMesh.userData.textureUrl = url;
  group.add(photoMesh);

  // Twin brass gallery picture light bars across the top
  const picLight = createPictureLight(mats, 1.9);
  picLight.position.set(0, outerH / 2 + 0.24, 0.02);
  group.add(picLight);

  // Dedicated warm museum spotlight wash
  const spot = new THREE.SpotLight(0xffe9c2, 22, 12, Math.PI / 4.8, 0.65, 1.4);
  spot.position.set(0, 2.8, 2.3);
  spot.target.position.set(0, 0, 0.1);
  group.add(spot);
  group.add(spot.target);

  // Engraved dark-espresso & gold tribute placard underneath
  const placard = createFramePlacard(mats, {
    title: '30th December · Birthday Tribute',
    metaLine: 'Tap or click to view every memory up close',
  });
  placard.scale.setScalar(1.38);
  placard.position.set(0, -outerH / 2 - 0.34, 0.04);
  group.add(placard);

  // Museum brass stanchion posts + draped burgundy velvet rope in front of the portrait
  const ropeGroup = new THREE.Group();
  const stanchionOffsetX = outerW / 2 - 0.25;
  const stanchionZ = 1.05;
  const postFloorY = -2.85; // relative to hero display y = 2.85

  const ropeMat = new THREE.MeshStandardMaterial({ color: 0x6b1d24, roughness: 0.9, metalness: 0.05 });

  for (const side of [-1, 1]) {
    const px = side * stanchionOffsetX;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.05, 18), mats.goldMat);
    base.position.set(px, postFloorY + 0.025, stanchionZ);
    ropeGroup.add(base);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.88, 12), mats.goldMat);
    pole.position.set(px, postFloorY + 0.46, stanchionZ);
    pole.castShadow = true;
    ropeGroup.add(pole);

    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.055, 14, 12), mats.goldMat);
    finial.position.set(px, postFloorY + 0.92, stanchionZ);
    ropeGroup.add(finial);
  }

  const curvePts = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    const rx = -stanchionOffsetX + t * stanchionOffsetX * 2;
    const sag = Math.sin(t * Math.PI) * 0.24;
    curvePts.push(new THREE.Vector3(rx, postFloorY + 0.82 - sag, stanchionZ));
  }
  const ropeCurve = new THREE.CatmullRomCurve3(curvePts);
  const rope = new THREE.Mesh(new THREE.TubeGeometry(ropeCurve, 24, 0.026, 8, false), ropeMat);
  rope.castShadow = true;
  ropeGroup.add(rope);
  group.add(ropeGroup);

  return { group, photoMesh, haloMat };
}

/**
 * Build the grand entrance foyer / corridor.
 * Visitor spawns at north end (0, 1.65, -5.0) looking SOUTH (+Z) toward the gallery archway.
 */
export function createFoyer(photoCount, foyerDescriptor, mats, viewItems = null) {
  const { group, colliders } = createRoom({
    width: FOYER_WIDTH,
    depth: FOYER_DEPTH,
    height: FOYER_HEIGHT,
    doorways: foyerDescriptor.doorways,
    mats,
    addRunner: true,
  });

  // Grand Welcome Title mounted above the south archway (directly ahead on entry!)
  const titleTex = createPlaqueTexture(
    [
      {
        text: 'A JOURNEY THROUGH YOUR LIFE',
        font: '600 84px "Cormorant Garamond", Georgia, serif',
        color: '#f8e09e',
        y: 185,
      },
      {
        text: 'Every picture holds a memory. Every memory tells a story.',
        font: 'italic 500 48px "Cormorant Garamond", Georgia, serif',
        color: '#efe2c9',
        y: 315,
      },
    ],
    {
      width: 2048,
      height: 440,
      bg: '#231911',
      borderColor: '#d9b35b',
    }
  );
  const southPlaque = createFramedPlaque(mats, titleTex, 8.6, 1.85, 0xffffff, 0.45);
  southPlaque.position.set(0, 6.25, FOYER_DEPTH / 2 - 0.16);
  southPlaque.rotation.y = Math.PI;
  group.add(southPlaque);

  // Monumental Birthday Tribute Collage Showcase on the south-east wing (visible immediately on entry!)
  const hero = createBirthdayHeroShowcase(mats, viewItems);
  hero.group.position.set(5.3, 2.85, FOYER_DEPTH / 2 - 0.18);
  hero.group.rotation.y = Math.PI;
  group.add(hero.group);

  // Decorative title on north wall
  const welcomeBackTex = createPlaqueTexture(
    [
      {
        text: 'WELCOME',
        font: '600 72px "Cormorant Garamond", Georgia, serif',
        color: '#f8e09e',
        y: 135,
      },
      {
        text: 'A Private Birthday Exhibition',
        font: 'italic 500 48px "Cormorant Garamond", Georgia, serif',
        color: '#efe2c9',
        y: 235,
      },
    ],
    {
      width: 1400,
      height: 360,
      bg: '#231911',
      borderColor: '#d9b35b',
    }
  );
  const northPlaque = createFramedPlaque(mats, welcomeBackTex, 5.4, 1.38, 0xffffff, 0.45);
  northPlaque.position.set(0, 4.1, -FOYER_DEPTH / 2 + 0.16);
  group.add(northPlaque);

  // Exhibit summary plaque on east wall (left when facing south)
  const exhibitLine = photoCount > 0
    ? `${photoCount} treasured memor${photoCount === 1 ? 'y' : 'ies'} await ahead`
    : 'Gallery ready for your photographs';
  const infoTex = createPlaqueTexture(
    [
      {
        text: 'THE COLLECTION',
        font: '600 44px "Inter", Arial, sans-serif',
        color: '#e8c46e',
        y: 112,
        letterSpacing: '4px',
      },
      {
        text: exhibitLine,
        font: 'italic 500 54px "Cormorant Garamond", Georgia, serif',
        color: '#fff4da',
        y: 215,
      },
      {
        text: 'Walk forward through the grand archway',
        font: '400 36px Georgia, serif',
        color: '#dfd0b5',
        y: 300,
      },
    ],
    {
      width: 1280,
      height: 390,
      bg: '#231911',
      borderColor: '#d9b35b',
    }
  );
  const eastPlaque = createFramedPlaque(mats, infoTex, 4.4, 1.34, 0xffffff, 0.45);
  eastPlaque.position.set(FOYER_WIDTH / 2 - 0.16, 2.35, 0);
  eastPlaque.rotation.y = -Math.PI / 2;
  group.add(eastPlaque);

  // Guidance plaque on west wall (right when facing south)
  const guideTex = createPlaqueTexture(
    [
      {
        text: 'GALLERY GUIDE',
        font: '600 44px "Inter", Arial, sans-serif',
        color: '#e8c46e',
        y: 112,
        letterSpacing: '4px',
      },
      {
        text: 'W A S D  to walk  •  Mouse to look',
        font: '500 44px Georgia, serif',
        color: '#fff4da',
        y: 215,
      },
      {
        text: 'Click or press E on any photo to inspect',
        font: '400 36px Georgia, serif',
        color: '#dfd0b5',
        y: 298,
      },
    ],
    {
      width: 1280,
      height: 390,
      bg: '#231911',
      borderColor: '#d9b35b',
    }
  );
  const westPlaque = createFramedPlaque(mats, guideTex, 4.4, 1.34, 0xffffff, 0.45);
  westPlaque.position.set(-FOYER_WIDTH / 2 + 0.16, 2.35, 0);
  westPlaque.rotation.y = Math.PI / 2;
  group.add(westPlaque);

  // Wide grand colonnade (x = ±5.6) so the birthday tribute centerpiece stays completely unobstructed
  const pillarPositions = [
    [-5.6, -3.2],
    [5.6, -3.2],
    [-5.6, 3.0],
    [5.6, 3.0],
  ];
  for (const [px, pz] of pillarPositions) {
    const { group: pillar, collider } = createPillar(mats, FOYER_HEIGHT, 0.34);
    pillar.position.set(px, 0, pz);
    group.add(pillar);
    colliders.push(collider);
  }

  // Symmetrical luxury velvet benches tucked neatly along the side aisles
  for (const side of [-1, 1]) {
    const { group: bench, collider } = createLuxuryBench(mats, { length: 2.6, width: 0.72 });
    bench.position.set(side * 7.2, 0, 0);
    bench.rotation.y = Math.PI / 2;
    group.add(bench);
    colliders.push(collider);
  }

  // Wall sconces flanking the south archway and north plaque
  for (const side of [-1, 1]) {
    const sconce = createWallSconce(mats);
    sconce.position.set(side * 2.55, 2.8, FOYER_DEPTH / 2 - 0.14);
    sconce.rotation.y = Math.PI;
    group.add(sconce);

    const northSconce = createWallSconce(mats);
    northSconce.position.set(side * 3.8, 2.8, -FOYER_DEPTH / 2 + 0.14);
    group.add(northSconce);
  }

  // Grand tiered crystal & gold chandelier centered overhead
  const chandelier = createChandelier(mats, {
    scale: 1.55,
    tiers: 2,
    addLight: true,
    lightIntensity: 28,
  });
  chandelier.position.set(0, FOYER_HEIGHT, 0);
  group.add(chandelier);

  // Floating golden dust motes
  const dust = createGoldenDustMotes(
    { width: FOYER_WIDTH - 3, depth: FOYER_DEPTH - 2, height: FOYER_HEIGHT },
    95
  );
  group.add(dust);

  group.position.set(foyerDescriptor.position.x, 0, foyerDescriptor.position.z);

  return { group, colliders, heroPhotoMesh: hero.photoMesh, heroGlowMat: hero.haloMat };
}
