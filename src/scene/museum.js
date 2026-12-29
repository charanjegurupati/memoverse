import * as THREE from 'three';
import { computeLayoutFromPhotos } from './layout.js';
import { createRoom } from './room.js';
import { createFoyer } from './foyer.js';
import { createFrame } from './frame.js';
import { createFriendshipRoom } from './friendshipRoom.js';
import { createMaterialLibrary } from './textures.js';
import { createSectionBanner, createPlaqueTexture, createFramedPlaque } from './signage.js';
import { createChandelier, createGoldenDustMotes } from './decor.js';
import { createAmbientLighting, createRoomLight } from './lighting.js';
import { createLazyPhotoLoader } from './textureLoader.js';
import { listPhotos, loadMuseumSettings } from '../storage/repository.js';

/**
 * Helper to place a wall banner slightly inside the specified wall of a room.
 */
function positionWallBanner(banner, wall, width, depth, y, inset = 0.16, lateral = 0) {
  switch (wall) {
    case 'north':
      banner.position.set(lateral, y, -depth / 2 + inset);
      banner.rotation.y = 0;
      break;
    case 'south':
      banner.position.set(lateral, y, depth / 2 - inset);
      banner.rotation.y = Math.PI;
      break;
    case 'east':
      banner.position.set(width / 2 - inset, y, lateral);
      banner.rotation.y = -Math.PI / 2;
      break;
    case 'west':
      banner.position.set(-width / 2 + inset, y, lateral);
      banner.rotation.y = Math.PI / 2;
      break;
  }
}

/**
 * Create the glowing golden "Our Personal Memories" entrance sign mounted above the doorway leading into it.
 */
function createFriendshipEntranceSign(mats, settings) {
  const tex = createPlaqueTexture(
    [
      {
        text: settings.friendshipRoomTitle || 'Our Personal Memories',
        font: '500 66px "Cormorant Garamond", Georgia, serif',
        color: '#f8df9c',
        y: 112,
      },
      {
        text: settings.friendshipRoomSubtitle || 'Step inside the final room',
        font: 'italic 36px "Cormorant Garamond", Georgia, serif',
        color: '#e6d7bd',
        y: 196,
      },
    ],
    {
      width: 1400,
      height: 270,
      bg: '#2b1d14',
      borderColor: '#d9b35b',
    }
  );
  return createFramedPlaque(mats, tex, 4.3, 0.84, 0xffffff, 0.52);
}

/**
 * Build the entire luxury museum scene dynamically from stored photographs & settings.
 */
export async function buildMuseum() {
  const [photos, settings] = await Promise.all([listPhotos(), loadMuseumSettings()]);
  const layout = computeLayoutFromPhotos(photos, { includeFriendshipRoom: true });
  const museumGroup = new THREE.Group();
  const collisionMeshes = [];
  const objectUrls = [];
  const photoMeshes = [];
  const viewItems = [];
  const roomBounds = [];
  const extraDisposers = [];
  const animatedObjects = {
    chandeliers: [],
    dustSystems: [],
    glowMaterials: [],
    emberSystems: [],
  };

  const mats = createMaterialLibrary();
  const lazyLoader = createLazyPhotoLoader();

  // Warm luxury ambient + hemisphere + soft directional skylight
  createAmbientLighting(museumGroup);

  const totalExhibitionPhotos = photos.length;

  for (let roomIndex = 0; roomIndex < layout.rooms.length; roomIndex++) {
    const roomDesc = layout.rooms[roomIndex];
    roomBounds.push({
      index: roomIndex,
      type: roomDesc.type,
      minX: roomDesc.position.x - roomDesc.width / 2,
      maxX: roomDesc.position.x + roomDesc.width / 2,
      minZ: roomDesc.position.z - roomDesc.depth / 2,
      maxZ: roomDesc.position.z + roomDesc.depth / 2,
    });

    if (roomDesc.type === 'foyer') {
      const { group: foyerGroup, colliders, heroPhotoMesh, heroGlowMat } = createFoyer(
        totalExhibitionPhotos,
        roomDesc,
        mats,
        viewItems
      );
      if (heroPhotoMesh) photoMeshes.push(heroPhotoMesh);
      if (heroGlowMat) animatedObjects.glowMaterials.push(heroGlowMat);
      if (roomDesc.friendshipDoorWall) {
        const sign = createFriendshipEntranceSign(mats, settings);
        positionWallBanner(
          sign,
          roomDesc.friendshipDoorWall,
          roomDesc.width,
          roomDesc.depth,
          4.65,
          0.18,
          roomDesc.friendshipDoorOffset || 0
        );
        foyerGroup.add(sign);
      } else if (roomDesc.exitWall && roomDesc.nextRoom?.section) {
        // Place Chapter I name board OUTSIDE the room, above the foyer archway leading into it
        const nextBanner = createSectionBanner(
          mats,
          roomDesc.nextRoom.section,
          roomDesc.nextRoom.partIndex || 0,
          roomDesc.nextRoom.totalParts || 1
        );
        nextBanner.scale.setScalar(0.84);
        positionWallBanner(
          nextBanner,
          roomDesc.exitWall,
          roomDesc.width,
          roomDesc.depth,
          4.64,
          0.18,
          roomDesc.exitDoorOffset || 0
        );
        foyerGroup.add(nextBanner);
      }
      museumGroup.add(foyerGroup);
      collisionMeshes.push(...colliders);

      foyerGroup.traverse((child) => {
        if (child.userData?.isChandelier) animatedObjects.chandeliers.push(child);
        if (child.userData?.isDustMotes) animatedObjects.dustSystems.push(child);
      });
      continue;
    }

    if (roomDesc.type === 'friendship') {
      const fRoom = createFriendshipRoom(roomDesc, roomDesc.photos || [], settings, mats, viewItems, lazyLoader, roomIndex);
      museumGroup.add(fRoom.group);
      collisionMeshes.push(...fRoom.colliders);
      objectUrls.push(...fRoom.objectUrls);
      photoMeshes.push(...fRoom.photoMeshes);
      animatedObjects.chandeliers.push(...fRoom.chandeliers);
      animatedObjects.glowMaterials.push(...fRoom.glowMaterials);
      animatedObjects.emberSystems.push(...fRoom.emberSystems);
      extraDisposers.push(fRoom.dispose);
      continue;
    }

    // Dynamic life-journey gallery room
    const { group, wallSegments, colliders } = createRoom({
      width: roomDesc.width,
      depth: roomDesc.depth,
      height: roomDesc.height,
      doorways: roomDesc.doorways,
      mats,
    });

    group.position.set(roomDesc.position.x, 0, roomDesc.position.z);

    // Mount the NEXT chapter's name board OUTSIDE its room (above this room's exit doorway)
    if (roomDesc.friendshipDoorWall) {
      const fSign = createFriendshipEntranceSign(mats, settings);
      positionWallBanner(
        fSign,
        roomDesc.friendshipDoorWall,
        roomDesc.width,
        roomDesc.depth,
        Math.min(roomDesc.height - 1.55, 4.75),
        0.18,
        roomDesc.friendshipDoorOffset || 0
      );
      group.add(fSign);
    } else if (roomDesc.exitWall && roomDesc.nextRoom?.section) {
      const nextBanner = createSectionBanner(
        mats,
        roomDesc.nextRoom.section,
        roomDesc.nextRoom.partIndex || 0,
        roomDesc.nextRoom.totalParts || 1
      );
      positionWallBanner(
        nextBanner,
        roomDesc.exitWall,
        roomDesc.width,
        roomDesc.depth,
        Math.min(roomDesc.height - 1.45, 4.82),
        0.18,
        roomDesc.exitDoorOffset || 0
      );
      group.add(nextBanner);
    }

    // Place ALL section photographs evenly across the widest unbroken wall segments
    const roomPhotos = roomDesc.photos || [];
    const frameable = wallSegments.filter((ws) => ws.segWidth >= 3.0);
    const sortedWalls = [...frameable].sort((a, b) => b.segWidth - a.segWidth);
    const FRAME_PAD = 0.48;

    // Prioritize widest full walls (typically the two long unbroken side walls)
    const wallCaps = sortedWalls.map((ws) =>
      Math.max(1, Math.floor((ws.segWidth - 1.6) / 2.65))
    );
    const allocation = new Array(sortedWalls.length).fill(0);
    let toAssign = roomPhotos.length;

    // Prefer filling the top 2 widest walls evenly first for clean museum symmetry
    const primaryCount = Math.min(2, sortedWalls.length);
    let guard = 0;
    while (toAssign > 0 && guard < 200) {
      guard++;
      let placedAny = false;
      const limit = allocation.slice(0, primaryCount).some((c, idx) => c < wallCaps[idx])
        ? primaryCount
        : sortedWalls.length;
      for (let i = 0; i < limit && toAssign > 0; i++) {
        if (allocation[i] < wallCaps[i]) {
          allocation[i]++;
          toAssign--;
          placedAny = true;
        }
      }
      if (!placedAny) break;
    }

    let localIdx = 0;
    for (let wi = 0; wi < sortedWalls.length; wi++) {
      const framesOnWall = allocation[wi];
      if (framesOnWall <= 0) continue;
      const ws = sortedWalls[wi];

      const usableLen = framesOnWall === 1 ? 0 : Math.max(2.0, ws.segWidth - 3.4);
      const stepLen = framesOnWall > 1 ? usableLen / (framesOnWall - 1) : ws.segWidth;
      const maxFrameW = framesOnWall === 1
        ? Math.max(1.2, Math.min(ws.segWidth - 1.8 - FRAME_PAD, 5.4))
        : Math.max(1.25, Math.min(stepLen - 0.55 - FRAME_PAD, 2.75));
      const maxFrameH = framesOnWall === 1
        ? Math.min(roomDesc.height - 2.9, 3.3)
        : 2.6;

      for (let f = 0; f < framesOnWall; f++) {
        if (localIdx >= roomPhotos.length) break;

        const photo = roomPhotos[localIdx];
        const url = photo.url || URL.createObjectURL(photo.blob);
        if (!photo.url) objectUrls.push(url);

        const viewIndex = viewItems.length;
        viewItems.push({ url, meta: photo });

        const frame = createFrame({
          textureUrl: url,
          photoWidth: photo.width,
          photoHeight: photo.height,
          mats,
          includePictureLight: true,
          photoMeta: photo,
          viewIndex,
          lazyLoader,
          roomIndex,
          maxFrameWidth: maxFrameW,
          maxFrameHeight: maxFrameH,
        });

        const framePos = ws.mesh.position.clone();
        if (framesOnWall > 1) {
          const lateral = -usableLen / 2 + f * stepLen;
          if (ws.wall === 'north' || ws.wall === 'south') {
            framePos.x += lateral;
          } else {
            framePos.z += lateral;
          }
        }
        framePos.y = Math.max(2.45, roomDesc.height * 0.40);

        frame.position.copy(framePos);
        frame.rotation.copy(ws.mesh.rotation);

        const wallNormal = new THREE.Vector3(0, 0, 1).applyEuler(ws.mesh.rotation);
        frame.position.add(wallNormal.multiplyScalar(0.16));

        group.add(frame);

        frame.traverse((child) => {
          if (child.isMesh && child.userData?.isPhoto) {
            photoMeshes.push(child);
          }
        });

        localIdx++;
      }
    }

    // Scale chandeliers and warm ambient room light (no extra SpotLights -> silky 60 FPS on mobile!)
    const hallLongX = roomDesc.width >= roomDesc.depth;
    const hallLen = Math.max(roomDesc.width, roomDesc.depth);
    const numFixtures = hallLen >= 18 ? 2 : 1;
    for (let fi = 0; fi < numFixtures; fi++) {
      const offset = numFixtures === 1 ? 0 : (fi === 0 ? -hallLen * 0.24 : hallLen * 0.24);
      const chandelier = createChandelier(mats, {
        scale: 0.96,
        tiers: 1,
        addLight: false,
      });
      chandelier.position.set(hallLongX ? offset : 0, roomDesc.height, hallLongX ? 0 : offset);
      group.add(chandelier);
      animatedObjects.chandeliers.push(chandelier);

      const light = createRoomLight(group, roomDesc.height, numFixtures > 1 ? 13 : 11, 0xffe4b8);
      light.position.set(hallLongX ? offset : 0, roomDesc.height - 1.4, hallLongX ? 0 : offset);
      light.distance = hallLen >= 18 ? 28 : 22;
    }

    const dust = createGoldenDustMotes(
      { width: roomDesc.width - 2.4, depth: roomDesc.depth - 2.4, height: roomDesc.height },
      40
    );
    group.add(dust);
    animatedObjects.dustSystems.push(dust);

    collisionMeshes.push(...colliders);
    museumGroup.add(group);
  }

  museumGroup.updateMatrixWorld(true);

  const dispose = () => {
    lazyLoader.dispose();

    const sharedMaterials = new Set(Object.values(mats).filter((v) => v && v.isMaterial));
    const disposedTextures = new Set();
    const disposedMaterials = new Set();

    museumGroup.traverse((child) => {
      if (child.isMesh || child.isPoints) {
        child.geometry?.dispose();
        const matList = Array.isArray(child.material) ? child.material : (child.material ? [child.material] : []);
        for (const m of matList) {
          if (sharedMaterials.has(m) || disposedMaterials.has(m)) continue;
          if (m.map && m.map.isCanvasTexture && !disposedTextures.has(m.map)) {
            disposedTextures.add(m.map);
            m.map.dispose();
          }
          if (child.userData?.isPhoto && m.map && !disposedTextures.has(m.map)) {
            disposedTextures.add(m.map);
            m.map.dispose();
          }
          disposedMaterials.add(m);
          m.dispose();
        }
      }
    });
    mats.dispose();
    extraDisposers.forEach((fn) => fn());
    objectUrls.forEach((url) => URL.revokeObjectURL(url));
    objectUrls.length = 0;
  };

  return {
    museumGroup,
    collisionMeshes,
    objectUrls,
    photoMeshes,
    viewItems,
    roomBounds,
    animatedObjects,
    layout,
    lazyLoader,
    dispose,
  };
}
