import * as THREE from 'three';
import { computeLayoutFromPhotos } from './layout.js';
import { createRoom } from './room.js';
import { createFoyer } from './foyer.js';
import { createFrame } from './frame.js';
import { createFriendshipRoom } from './friendshipRoom.js';
import { createMaterialLibrary } from './textures.js';
import { createSectionBanner, createPlaqueTexture, createFramedPlaque } from './signage.js';
import { createChandelier, createGoldenDustMotes } from './decor.js';
import { createAmbientLighting, createRoomLight, createFrameSpotlight } from './lighting.js';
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

    // Section banner above entry wall doorway
    if (roomDesc.section && roomDesc.entryWall) {
      const banner = createSectionBanner(
        mats,
        roomDesc.section,
        roomDesc.partIndex || 0,
        roomDesc.totalParts || 1
      );
      positionWallBanner(
        banner,
        roomDesc.entryWall,
        roomDesc.width,
        roomDesc.depth,
        Math.min(roomDesc.height - 1.45, 5.15),
        0.16,
        roomDesc.entryDoorOffset || 0
      );
      group.add(banner);
    }

    // Elegant "Our Personal Memories" sign above doorway leading into the final room!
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
    }

    // Place section photographs strictly from roomDesc.photos
    const roomPhotos = roomDesc.photos || [];
    const frameable = wallSegments.filter((ws) => ws.segWidth >= 3.0);
    const sortedWalls = [...frameable].sort((a, b) => b.segWidth - a.segWidth);
    let localIdx = 0;

    const MAX_SPOTLIGHTS_PER_ROOM = 2;
    let spotlightsAdded = 0;

    for (const ws of sortedWalls) {
      if (localIdx >= roomPhotos.length) break;

      const remaining = roomPhotos.length - localIdx;
      const canPlaceTwo = ws.segWidth >= 8.5 && remaining >= 2;
      const framesOnWall = canPlaceTwo ? 2 : 1;
      const isFeatureWall = framesOnWall === 1;

      for (let f = 0; f < framesOnWall; f++) {
        if (localIdx >= roomPhotos.length) break;

        const photo = roomPhotos[localIdx];
        const url = photo.url || URL.createObjectURL(photo.blob);
        if (!photo.url) objectUrls.push(url);

        const viewIndex = viewItems.length;
        viewItems.push({ url, meta: photo });

        const frameOpts = {
          textureUrl: url,
          photoWidth: photo.width,
          photoHeight: photo.height,
          mats,
          includePictureLight: true,
          photoMeta: photo,
          viewIndex,
          lazyLoader,
          roomIndex,
        };

        // Account for mat + gold lip + walnut frame outer thickness (~0.46m total)
        // so the ENTIRE frame & picture always fit comfortably inside its wall segment.
        const FRAME_PAD = 0.48;
        if (isFeatureWall) {
          frameOpts.maxFrameWidth = Math.max(1.2, Math.min(ws.segWidth - 1.8 - FRAME_PAD, 5.4));
          frameOpts.maxFrameHeight = Math.min(roomDesc.height - 2.9, 3.3);
        } else {
          frameOpts.maxFrameWidth = Math.max(1.2, Math.min(ws.segWidth / 2 - 1.35 - FRAME_PAD, 3.4));
          frameOpts.maxFrameHeight = 2.7;
        }

        const frame = createFrame(frameOpts);

        const framePos = ws.mesh.position.clone();
        if (framesOnWall === 2) {
          const halfFrame = (frame.userData.frameWidth || 2.8) / 2;
          const maxOffset = Math.max(0.8, ws.segWidth / 2 - halfFrame - 0.55);
          const offsetAmount = Math.min(ws.segWidth * 0.25, maxOffset);
          if (ws.wall === 'north' || ws.wall === 'south') {
            framePos.x += (f === 0 ? -offsetAmount : offsetAmount);
          } else {
            framePos.z += (f === 0 ? -offsetAmount : offsetAmount);
          }
        }
        framePos.y = Math.max(2.35, roomDesc.height * 0.41);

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

        if (spotlightsAdded < MAX_SPOTLIGHTS_PER_ROOM) {
          const spotlight = createFrameSpotlight(framePos.clone(), ws.wall, roomDesc.height);
          group.add(spotlight);
          group.add(spotlight.target);
          spotlightsAdded++;
        }

        localIdx++;
      }
    }

    const chandelier = createChandelier(mats, {
      scale: 0.92,
      tiers: 1,
      addLight: false,
    });
    chandelier.position.set(0, roomDesc.height, 0);
    group.add(chandelier);
    animatedObjects.chandeliers.push(chandelier);

    createRoomLight(group, roomDesc.height, 18, 0xffe6bd);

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
