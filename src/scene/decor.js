import * as THREE from 'three';

/**
 * Luxury architectural decor builders (chandeliers, fluted pillars,
 * velvet benches, wall sconces, recessed downlights, floating dust motes).
 */

/**
 * Create a grand multi-tiered crystal & antique gold chandelier.
 */
export function createChandelier(mats, { scale = 1.0, tiers = 2, addLight = true, lightIntensity = 18 } = {}) {
  const group = new THREE.Group();

  // Ceiling medallion rosette
  const medallion = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.56, 0.08, 24), mats.trimCreamMat);
  medallion.position.y = -0.04;
  group.add(medallion);

  const medRing = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.025, 10, 28), mats.goldMat);
  medRing.rotation.x = Math.PI / 2;
  medRing.position.y = -0.08;
  group.add(medRing);

  // Central suspension chain / rod
  const stemHeight = 1.25;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, stemHeight, 12), mats.goldMat);
  stem.position.y = -stemHeight / 2;
  group.add(stem);

  // Central ornamental hub
  const hub = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 12), mats.goldMat);
  hub.position.y = -stemHeight;
  group.add(hub);

  const dropTip = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), mats.crystalMat);
  dropTip.scale.set(0.7, 1.5, 0.7);
  dropTip.position.y = -stemHeight - 0.65;
  group.add(dropTip);

  // Tiers of brass rings, candle globes, and hanging crystals
  const tierDefs = tiers >= 2
    ? [
        { radius: 0.98, y: -stemHeight - 0.22, bulbs: 8, crystals: 16 },
        { radius: 0.58, y: -stemHeight + 0.16, bulbs: 6, crystals: 10 },
      ]
    : [
        { radius: 0.68, y: -stemHeight - 0.08, bulbs: 6, crystals: 12 },
      ];

  for (const tier of tierDefs) {
    // Primary ring
    const ring = new THREE.Mesh(new THREE.TorusGeometry(tier.radius, 0.026, 10, 36), mats.goldMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = tier.y;
    group.add(ring);

    // Subtle secondary crystal ring
    const innerRing = new THREE.Mesh(new THREE.TorusGeometry(tier.radius * 0.92, 0.012, 8, 32), mats.brassMat);
    innerRing.rotation.x = Math.PI / 2;
    innerRing.position.y = tier.y - 0.1;
    group.add(innerRing);

    // Spokes from hub
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, tier.radius, 6), mats.goldMat);
      spoke.position.set(Math.cos(a) * tier.radius * 0.5, tier.y, Math.sin(a) * tier.radius * 0.5);
      spoke.rotation.z = Math.PI / 2;
      spoke.rotation.y = -a;
      group.add(spoke);
    }

    // Candle arms + glowing frosted globes
    for (let b = 0; b < tier.bulbs; b++) {
      const a = (b / tier.bulbs) * Math.PI * 2;
      const bx = Math.cos(a) * (tier.radius + 0.06);
      const bz = Math.sin(a) * (tier.radius + 0.06);

      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.028, 0.04, 10), mats.goldMat);
      cup.position.set(bx, tier.y + 0.04, bz);
      group.add(cup);

      const globe = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 10), mats.bulbMat);
      globe.position.set(bx, tier.y + 0.11, bz);
      group.add(globe);
    }

    // Hanging teardrop crystal prisms
    for (let c = 0; c < tier.crystals; c++) {
      const a = (c / tier.crystals) * Math.PI * 2;
      const r = tier.radius * (c % 2 === 0 ? 0.96 : 0.72);
      const dropLen = c % 2 === 0 ? 0.24 : 0.34;
      const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.048, 0), mats.crystalMat);
      crystal.scale.set(0.65, 1.8, 0.65);
      crystal.position.set(Math.cos(a) * r, tier.y - dropLen, Math.sin(a) * r);
      group.add(crystal);
    }
  }

  group.scale.setScalar(scale);

  if (addLight) {
    const light = new THREE.PointLight(0xffdfab, lightIntensity, 28, 1.6);
    light.position.set(0, (-stemHeight - 0.5) * scale, 0);
    light.castShadow = false;
    group.add(light);
  }

  group.userData.isChandelier = true;
  return group;
}

/**
 * Create a classical fluted marble pillar with gold base and capital bands.
 * Returns { group, collider } where collider is the solid shaft mesh for collision.
 */
export function createPillar(mats, height = 9, radius = 0.34) {
  const group = new THREE.Group();

  // Square plinth base
  const plinthH = 0.42;
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(radius * 2.9, plinthH, radius * 2.9), mats.darkMarbleMat);
  plinth.position.y = plinthH / 2;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);

  // Gold base collar
  const baseCollar = new THREE.Mesh(new THREE.BoxGeometry(radius * 2.65, 0.08, radius * 2.65), mats.goldMat);
  baseCollar.position.y = plinthH + 0.04;
  group.add(baseCollar);

  // Torus molding
  const torusBase = new THREE.Mesh(new THREE.TorusGeometry(radius * 1.12, 0.06, 10, 20), mats.pillarMarbleMat);
  torusBase.rotation.x = Math.PI / 2;
  torusBase.position.y = plinthH + 0.14;
  group.add(torusBase);

  // Fluted column shaft (16 facets reads cleanly as classical fluting)
  const capH = 0.55;
  const shaftH = Math.max(1, height - plinthH - capH - 0.14);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.88, radius, shaftH, 16), mats.pillarMarbleMat);
  shaft.position.y = plinthH + 0.14 + shaftH / 2;
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  group.add(shaft);

  // Gold necking ring at top of shaft
  const neckRing = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.94, 0.038, 10, 20), mats.goldMat);
  neckRing.rotation.x = Math.PI / 2;
  neckRing.position.y = height - capH - 0.02;
  group.add(neckRing);

  // Flared capital
  const capital = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.32, radius * 0.92, 0.34, 16), mats.trimCreamMat);
  capital.position.y = height - capH + 0.17;
  group.add(capital);

  // Abacus slab
  const abacus = new THREE.Mesh(new THREE.BoxGeometry(radius * 2.95, 0.18, radius * 2.95), mats.trimCreamMat);
  abacus.position.y = height - 0.09;
  group.add(abacus);

  // Gold abacus trim
  const abacusTrim = new THREE.Mesh(new THREE.BoxGeometry(radius * 3.02, 0.04, radius * 3.02), mats.goldMat);
  abacusTrim.position.y = height - 0.2;
  group.add(abacusTrim);

  // Collision proxy covering the plinth footprint up to eye level
  const collider = new THREE.Mesh(
    new THREE.BoxGeometry(radius * 2.9, 2.4, radius * 2.9),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  collider.position.y = 1.2;
  group.add(collider);

  return { group, collider };
}

/**
 * Create a luxury museum bench (dark walnut base, cream velvet seat, gold accents).
 */
export function createLuxuryBench(mats, { length = 2.4, width = 0.72 } = {}) {
  const group = new THREE.Group();

  // Cushion
  const cushion = new THREE.Mesh(new THREE.BoxGeometry(length, 0.14, width), mats.velvetCreamMat);
  cushion.position.y = 0.44;
  cushion.castShadow = true;
  cushion.receiveShadow = true;
  group.add(cushion);

  // Gold piping border under cushion
  const piping = new THREE.Mesh(new THREE.BoxGeometry(length + 0.04, 0.035, width + 0.04), mats.goldMat);
  piping.position.y = 0.36;
  group.add(piping);

  // Walnut apron frame
  const apron = new THREE.Mesh(new THREE.BoxGeometry(length - 0.06, 0.1, width - 0.06), mats.walnutMat);
  apron.position.y = 0.3;
  apron.castShadow = true;
  group.add(apron);

  // Four legs with gold ferrules
  const lx = length / 2 - 0.16;
  const lz = width / 2 - 0.12;
  const legPositions = [
    [-lx, -lz],
    [lx, -lz],
    [-lx, lz],
    [lx, lz],
  ];
  for (const [x, z] of legPositions) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.28, 0.08), mats.walnutMat);
    leg.position.set(x, 0.14, z);
    leg.castShadow = true;
    group.add(leg);

    const ferrule = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.06, 0.09), mats.goldMat);
    ferrule.position.set(x, 0.03, z);
    group.add(ferrule);
  }

  // Invisible collision proxy
  const collider = new THREE.Mesh(
    new THREE.BoxGeometry(length, 1.8, width),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  collider.position.y = 0.9;
  group.add(collider);

  return { group, collider };
}

/**
 * Create an elegant antique gold wall sconce.
 */
export function createWallSconce(mats) {
  const group = new THREE.Group();

  const backplate = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.34, 0.04), mats.goldMat);
  backplate.position.z = 0.02;
  group.add(backplate);

  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.16, 8), mats.brassMat);
  arm.rotation.x = Math.PI / 2;
  arm.position.set(0, -0.02, 0.1);
  group.add(arm);

  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.03, 0.04, 10), mats.goldMat);
  cup.position.set(0, 0.02, 0.17);
  group.add(cup);

  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.105, 0.2, 12), mats.bulbMat);
  shade.position.set(0, 0.15, 0.17);
  group.add(shade);

  return group;
}

/**
 * Create a recessed ceiling downlight fixture trim disc (visual only).
 */
export function createCeilingDownlight(mats, radius = 0.16) {
  const group = new THREE.Group();
  const trim = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.022, 8, 20), mats.goldMat);
  trim.rotation.x = Math.PI / 2;
  group.add(trim);

  const lens = new THREE.Mesh(new THREE.CircleGeometry(radius - 0.015, 20), mats.downlightGlowMat);
  lens.rotation.x = Math.PI / 2;
  lens.position.y = -0.005;
  group.add(lens);
  return group;
}

/**
 * Create a subtle brass gallery picture light mounted above a frame.
 */
export function createPictureLight(mats, barWidth = 0.8) {
  const group = new THREE.Group();

  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.03), mats.brassMat);
  group.add(plate);

  const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.24, 6), mats.brassMat);
  armL.rotation.x = Math.PI / 2.2;
  armL.position.set(-barWidth * 0.22, -0.02, 0.12);
  group.add(armL);

  const armR = armL.clone();
  armR.position.x = barWidth * 0.22;
  group.add(armR);

  const hoodMat = new THREE.MeshStandardMaterial({
    color: mats.goldMat.color.getHex(),
    metalness: 0.88,
    roughness: 0.28,
    side: THREE.DoubleSide,
  });
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, barWidth, 12, 1, false, 0, Math.PI), hoodMat);
  shade.rotation.z = Math.PI / 2;
  shade.rotation.x = -0.35;
  shade.position.set(0, -0.04, 0.24);
  group.add(shade);

  const strip = new THREE.Mesh(new THREE.BoxGeometry(barWidth * 0.88, 0.014, 0.02), mats.bulbMat);
  strip.position.set(0, -0.055, 0.24);
  group.add(strip);

  return group;
}

/**
 * Create subtle drifting warm golden dust motes for gallery atmosphere.
 */
export function createGoldenDustMotes(bounds = { width: 16, depth: 12, height: 8 }, count = 85) {
  const positions = new Float32Array(count * 3);
  const speeds = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * bounds.width;
    positions[i * 3 + 1] = 0.8 + Math.random() * (bounds.height - 1.4);
    positions[i * 3 + 2] = (Math.random() - 0.5) * bounds.depth;
    speeds[i] = 0.15 + Math.random() * 0.3;
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  const mat = new THREE.PointsMaterial({
    color: 0xffdf9a,
    size: 0.055,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const points = new THREE.Points(geom, mat);
  points.userData.speeds = speeds;
  points.userData.maxHeight = bounds.height - 0.6;
  points.userData.isDustMotes = true;
  return points;
}
