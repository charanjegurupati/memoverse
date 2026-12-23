import { createRoom } from './room.js';
import { FOYER_WIDTH, FOYER_DEPTH, FOYER_HEIGHT } from './layout.js';
import { createPlaqueTexture, createFramedPlaque } from './signage.js';
import {
  createChandelier,
  createPillar,
  createLuxuryBench,
  createWallSconce,
  createGoldenDustMotes,
} from './decor.js';

/**
 * Build the grand entrance foyer / corridor.
 * Visitor spawns at north end (0, 1.65, -5.0) looking SOUTH (+Z) toward the gallery archway.
 */
export function createFoyer(photoCount, foyerDescriptor, mats) {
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

  // Classical colonnade: 4 fluted marble pillars flanking the central aisle
  const pillarPositions = [
    [-3.6, -3.2],
    [3.6, -3.2],
    [-3.6, 3.0],
    [3.6, 3.0],
  ];
  for (const [px, pz] of pillarPositions) {
    const { group: pillar, collider } = createPillar(mats, FOYER_HEIGHT, 0.34);
    pillar.position.set(px, 0, pz);
    group.add(pillar);
    colliders.push(collider);
  }

  // Symmetrical luxury velvet benches on left & right
  for (const side of [-1, 1]) {
    const { group: bench, collider } = createLuxuryBench(mats, { length: 2.6, width: 0.72 });
    bench.position.set(side * 6.0, 0, 0);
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

  return { group, colliders };
}
