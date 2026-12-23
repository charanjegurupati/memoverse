import * as THREE from 'three';
import { createCeilingDownlight } from './decor.js';

const WALL_THICKNESS = 0.22; // 22cm thick walls

/**
 * Create a single luxury museum room.
 * @param {object} opts
 * @param {number} opts.width      - room width (X axis)
 * @param {number} opts.depth      - room depth (Z axis)
 * @param {number} opts.height     - room height (Y axis)
 * @param {Array}  opts.doorways   - array of { wall, position, width, height }
 * @param {object} [opts.mats]     - material library from createMaterialLibrary()
 * @param {boolean} [opts.addRunner=false] - add central marble & gold runner border
 * @returns {{ group: THREE.Group, wallSegments: Array<{ mesh, wall, segWidth }>, colliders: THREE.Object3D[] }}
 */
export function createRoom({ width, depth, height, doorways = [], mats = null, addRunner = false }) {
  const group = new THREE.Group();
  const wallSegments = [];
  const colliders = [];

  const wallMat = mats ? mats.wallMat : new THREE.MeshStandardMaterial({ color: 0xf5efe3 });
  const wainscotMat = mats ? mats.wainscotMat : new THREE.MeshStandardMaterial({ color: 0xeee5d5 });
  const trimCreamMat = mats ? mats.trimCreamMat : new THREE.MeshStandardMaterial({ color: 0xf7f1e6 });
  const floorMat = mats
    ? mats.createFloorMaterial(width, depth)
    : new THREE.MeshStandardMaterial({ color: 0xeee6d8, roughness: 0.35, metalness: 0.08, side: THREE.DoubleSide });
  const ceilMat = mats ? mats.ceilingMat : new THREE.MeshStandardMaterial({ color: 0xfcf8f1, side: THREE.DoubleSide });
  const baseboardMat = mats ? mats.darkMarbleMat : new THREE.MeshStandardMaterial({ color: 0x2c241d });
  const goldMat = mats ? mats.goldMat : new THREE.MeshStandardMaterial({ color: 0xc9a54e, metalness: 0.85, roughness: 0.28 });

  // Floor (polished marble)
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  // Perimeter gold inlay border inside the room floor (spaced heights avoid z-fighting at distance)
  const borderInset = 0.85;
  const borderW = 0.07;
  if (width > borderInset * 2 + 1 && depth > borderInset * 2 + 1) {
    const northBorder = new THREE.Mesh(new THREE.PlaneGeometry(width - borderInset * 2, borderW), goldMat);
    northBorder.rotation.x = -Math.PI / 2;
    northBorder.position.set(0, 0.008, -depth / 2 + borderInset);
    group.add(northBorder);

    const southBorder = northBorder.clone();
    southBorder.position.z = depth / 2 - borderInset;
    group.add(southBorder);

    const eastBorder = new THREE.Mesh(new THREE.PlaneGeometry(borderW, depth - borderInset * 2), goldMat);
    eastBorder.rotation.x = -Math.PI / 2;
    eastBorder.position.set(width / 2 - borderInset, 0.008, 0);
    group.add(eastBorder);

    const westBorder = eastBorder.clone();
    westBorder.position.x = -width / 2 + borderInset;
    group.add(westBorder);
  }

  // Optional central runner inlay (used in entrance corridor)
  if (addRunner && mats) {
    const runnerW = 2.6;
    const runnerD = depth - 1.2;
    const runner = new THREE.Mesh(new THREE.PlaneGeometry(runnerW, runnerD), mats.runnerMat);
    runner.rotation.x = -Math.PI / 2;
    runner.position.set(0, 0.014, 0);
    runner.receiveShadow = true;
    group.add(runner);

    // Dual gold runner edge strips
    for (const side of [-1, 1]) {
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.06, runnerD), goldMat);
      strip.rotation.x = -Math.PI / 2;
      strip.position.set(side * (runnerW / 2 - 0.1), 0.02, 0);
      group.add(strip);
    }
  }

  // Ceiling (warm alabaster)
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), ceilMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = height;
  ceiling.receiveShadow = true;
  group.add(ceiling);

  // Subtle recessed ceiling coffer border frame
  const cofferInset = 1.4;
  if (width > cofferInset * 2 + 2 && depth > cofferInset * 2 + 2) {
    const cofferH = 0.14;
    const cofferT = 0.22;
    const cLenX = width - cofferInset * 2;
    const cLenZ = depth - cofferInset * 2;

    const beamN = new THREE.Mesh(new THREE.BoxGeometry(cLenX, cofferH, cofferT), trimCreamMat);
    beamN.position.set(0, height - cofferH / 2, -cLenZ / 2);
    group.add(beamN);

    const beamS = beamN.clone();
    beamS.position.z = cLenZ / 2;
    group.add(beamS);

    const beamE = new THREE.Mesh(new THREE.BoxGeometry(cofferT, cofferH, cLenZ), trimCreamMat);
    beamE.position.set(cLenX / 2, height - cofferH / 2, 0);
    group.add(beamE);

    const beamW = beamE.clone();
    beamW.position.x = -cLenX / 2;
    group.add(beamW);

    // Thin gold inner reveal on ceiling coffer
    const gN = new THREE.Mesh(new THREE.BoxGeometry(cLenX - 0.2, 0.03, 0.04), goldMat);
    gN.position.set(0, height - cofferH + 0.015, -cLenZ / 2 + cofferT / 2 + 0.01);
    group.add(gN);

    const gS = gN.clone();
    gS.position.z = cLenZ / 2 - cofferT / 2 - 0.01;
    group.add(gS);

    const gE = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, cLenZ - 0.2), goldMat);
    gE.position.set(cLenX / 2 - cofferT / 2 - 0.01, height - cofferH + 0.015, 0);
    group.add(gE);

    const gW = gE.clone();
    gW.position.x = -cLenX / 2 + cofferT / 2 + 0.01;
    group.add(gW);
  }

  // Subtle ceiling downlights in room corners
  if (mats) {
    const dx = Math.max(2, width / 2 - 2.3);
    const dz = Math.max(2, depth / 2 - 2.3);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const dl = createCeilingDownlight(mats, 0.14);
        dl.position.set(sx * dx, height - 0.01, sz * dz);
        group.add(dl);
      }
    }
  }

  // Build walls with doorway cutouts + luxury molding details
  const wallDefs = [
    { name: 'north', axis: 'x', pos: [0, height / 2, -depth / 2], rot: [0, 0, 0], length: width },
    { name: 'south', axis: 'x', pos: [0, height / 2, depth / 2], rot: [0, Math.PI, 0], length: width },
    { name: 'east',  axis: 'z', pos: [width / 2, height / 2, 0], rot: [0, -Math.PI / 2, 0], length: depth },
    { name: 'west',  axis: 'z', pos: [-width / 2, height / 2, 0], rot: [0, Math.PI / 2, 0], length: depth },
  ];

  for (const wallDef of wallDefs) {
    const wallDoorways = doorways.filter((d) => d.wall === wallDef.name);
    const segments = splitWallByDoorways(wallDef.length, height, wallDoorways);

    for (const seg of segments) {
      if (seg.isDoorway) continue;

      const geom = new THREE.BoxGeometry(seg.width, height, WALL_THICKNESS);
      const mesh = new THREE.Mesh(geom, wallMat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;

      const offset = seg.center - wallDef.length / 2;
      if (wallDef.axis === 'x') {
        mesh.position.set(wallDef.pos[0] + offset, wallDef.pos[1], wallDef.pos[2]);
      } else {
        mesh.position.set(wallDef.pos[0], wallDef.pos[1], wallDef.pos[2] + offset);
      }
      mesh.rotation.set(...wallDef.rot);

      group.add(mesh);
      wallSegments.push({ mesh, wall: wallDef.name, segWidth: seg.width });
      colliders.push(mesh);

      // Dark marble baseboard
      const bb = new THREE.Mesh(
        new THREE.BoxGeometry(seg.width, 0.22, WALL_THICKNESS + 0.04),
        baseboardMat
      );
      bb.position.copy(mesh.position);
      bb.position.y = 0.11;
      bb.rotation.copy(mesh.rotation);
      group.add(bb);

      // Antique gold trim strip above baseboard
      const bbGold = new THREE.Mesh(
        new THREE.BoxGeometry(seg.width, 0.032, WALL_THICKNESS + 0.06),
        goldMat
      );
      bbGold.position.copy(mesh.position);
      bbGold.position.y = 0.236;
      bbGold.rotation.copy(mesh.rotation);
      group.add(bbGold);

      // Lower wainscot band (subtle ivory depth)
      const wainscotH = 0.88;
      const wainscot = new THREE.Mesh(
        new THREE.BoxGeometry(seg.width, wainscotH, WALL_THICKNESS + 0.015),
        wainscotMat
      );
      wainscot.position.copy(mesh.position);
      wainscot.position.y = 0.25 + wainscotH / 2;
      wainscot.rotation.copy(mesh.rotation);
      wainscot.receiveShadow = true;
      group.add(wainscot);

      // Chair rail molding + fine gold stripe
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(seg.width, 0.06, WALL_THICKNESS + 0.055),
        trimCreamMat
      );
      rail.position.copy(mesh.position);
      rail.position.y = 1.15;
      rail.rotation.copy(mesh.rotation);
      group.add(rail);

      const railGold = new THREE.Mesh(
        new THREE.BoxGeometry(seg.width, 0.022, WALL_THICKNESS + 0.068),
        goldMat
      );
      railGold.position.copy(mesh.position);
      railGold.position.y = 1.185;
      railGold.rotation.copy(mesh.rotation);
      group.add(railGold);

      // Crown molding at top of wall
      const crown = new THREE.Mesh(
        new THREE.BoxGeometry(seg.width, 0.2, WALL_THICKNESS + 0.1),
        trimCreamMat
      );
      crown.position.copy(mesh.position);
      crown.position.y = height - 0.1;
      crown.rotation.copy(mesh.rotation);
      group.add(crown);

      const crownGold = new THREE.Mesh(
        new THREE.BoxGeometry(seg.width, 0.032, WALL_THICKNESS + 0.12),
        goldMat
      );
      crownGold.position.copy(mesh.position);
      crownGold.position.y = height - 0.21;
      crownGold.rotation.copy(mesh.rotation);
      group.add(crownGold);
    }

    // Doorway header wall + luxury architectural architrave casing
    for (const dw of wallDoorways) {
      const topH = height - dw.height;
      const offset = dw.position - wallDef.length / 2;
      const cx = wallDef.axis === 'x' ? wallDef.pos[0] + offset : wallDef.pos[0];
      const cz = wallDef.axis === 'x' ? wallDef.pos[2] : wallDef.pos[2] + offset;

      if (topH > 0) {
        const header = new THREE.Mesh(new THREE.BoxGeometry(dw.width, topH, WALL_THICKNESS), wallMat);
        header.position.set(cx, dw.height + topH / 2, cz);
        header.rotation.set(...wallDef.rot);
        header.receiveShadow = true;
        group.add(header);

        // Matching crown molding above doorway
        const dwCrown = new THREE.Mesh(
          new THREE.BoxGeometry(dw.width + 0.3, 0.2, WALL_THICKNESS + 0.1),
          trimCreamMat
        );
        dwCrown.position.set(cx, height - 0.1, cz);
        dwCrown.rotation.set(...wallDef.rot);
        group.add(dwCrown);

        const dwCrownGold = new THREE.Mesh(
          new THREE.BoxGeometry(dw.width + 0.3, 0.032, WALL_THICKNESS + 0.12),
          goldMat
        );
        dwCrownGold.position.set(cx, height - 0.21, cz);
        dwCrownGold.rotation.set(...wallDef.rot);
        group.add(dwCrownGold);
      }

      // Grand doorway casing (side pilasters + lintel + gold inner trim)
      const casingGroup = new THREE.Group();
      casingGroup.position.set(cx, 0, cz);
      casingGroup.rotation.set(...wallDef.rot);

      const casingW = 0.22;
      const casingDepth = WALL_THICKNESS + 0.1;

      for (const side of [-1, 1]) {
        const jamb = new THREE.Mesh(new THREE.BoxGeometry(casingW, dw.height + 0.22, casingDepth), trimCreamMat);
        jamb.position.set(side * (dw.width / 2 + casingW / 2 - 0.02), (dw.height + 0.22) / 2, 0);
        jamb.castShadow = true;
        casingGroup.add(jamb);

        const goldReveal = new THREE.Mesh(new THREE.BoxGeometry(0.035, dw.height, casingDepth + 0.025), goldMat);
        goldReveal.position.set(side * (dw.width / 2 + 0.01), dw.height / 2, 0);
        casingGroup.add(goldReveal);

        const baseBlock = new THREE.Mesh(new THREE.BoxGeometry(casingW + 0.06, 0.28, casingDepth + 0.04), baseboardMat);
        baseBlock.position.set(side * (dw.width / 2 + casingW / 2 - 0.02), 0.14, 0);
        casingGroup.add(baseBlock);
      }

      // Lintel header bar
      const lintel = new THREE.Mesh(
        new THREE.BoxGeometry(dw.width + casingW * 2 + 0.22, 0.28, casingDepth + 0.06),
        trimCreamMat
      );
      lintel.position.set(0, dw.height + 0.14, 0);
      lintel.castShadow = true;
      casingGroup.add(lintel);

      // Gold frieze line across lintel
      const lintelGold = new THREE.Mesh(
        new THREE.BoxGeometry(dw.width + casingW * 2 + 0.26, 0.045, casingDepth + 0.085),
        goldMat
      );
      lintelGold.position.set(0, dw.height + 0.02, 0);
      casingGroup.add(lintelGold);

      // Inner soffit gold trim
      const soffitGold = new THREE.Mesh(
        new THREE.BoxGeometry(dw.width + 0.06, 0.04, casingDepth + 0.03),
        goldMat
      );
      soffitGold.position.set(0, dw.height + 0.28, 0);
      casingGroup.add(soffitGold);

      group.add(casingGroup);
    }
  }

  return { group, wallSegments, colliders };
}

/**
 * Split a wall into solid segments and doorway gaps.
 */
function splitWallByDoorways(wallLength, wallHeight, doorways) {
  if (doorways.length === 0) {
    return [{ width: wallLength, center: wallLength / 2, isDoorway: false }];
  }

  const sorted = [...doorways].sort((a, b) => (a.position - a.width / 2) - (b.position - b.width / 2));
  const segments = [];
  let cursor = 0;

  for (const dw of sorted) {
    const dwStart = dw.position - dw.width / 2;
    const dwEnd = dw.position + dw.width / 2;
    dw.height = dw.height || 3.8;

    if (dwStart > cursor) {
      const w = dwStart - cursor;
      segments.push({ width: w, center: cursor + w / 2, isDoorway: false });
    }
    segments.push({ width: dw.width, center: dw.position, isDoorway: true });
    cursor = dwEnd;
  }

  if (cursor < wallLength) {
    const w = wallLength - cursor;
    segments.push({ width: w, center: cursor + w / 2, isDoorway: false });
  }

  return segments;
}
