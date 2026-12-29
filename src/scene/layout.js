import { groupLifePhotosBySection, getFriendshipPhotos } from '../data/sections.js';

const GALLERY_WIDTH = 14;
const GALLERY_DEPTH = 11;
const GALLERY_HEIGHT = 7;
const FOYER_WIDTH = 18;
const FOYER_DEPTH = 14;
const FOYER_HEIGHT = 9;
const FRAMES_PER_ROOM = 16; // spacious luxury halls hold up to 16 photos comfortably
const DOORWAY_WIDTH = 2.8;
const DOORWAY_HEIGHT = 3.8;
const MIN_DOORWAY_WALL_CLEAR = DOORWAY_WIDTH + 1.2;

/**
 * Return the opposite wall name.
 */
function oppositeWall(wall) {
  switch (wall) {
    case 'north': return 'south';
    case 'south': return 'north';
    case 'east':  return 'west';
    case 'west':  return 'east';
  }
}

/**
 * Dynamically size & orient a gallery room along its entry->exit axis so large chapters
 * (up to 16 photos) feel spacious and comfortable instead of creating excessive tiny rooms.
 */
function dimensionsForCount(count, dir = { dx: 0, dz: 1 }) {
  let longAxis;
  let crossAxis;
  let height;

  if (count <= 2) {
    longAxis = 9.5; crossAxis = 11.0; height = 6.8;
  } else if (count <= 4) {
    longAxis = 11.0; crossAxis = 12.5; height = 7.0;
  } else if (count <= 8) {
    longAxis = 14.5; crossAxis = 12.5; height = 7.0;
  } else if (count <= 12) {
    const perSide = Math.ceil(count / 2);
    longAxis = Math.max(19.5, perSide * 3.15 + 3.0);
    crossAxis = 13.5;
    height = 7.2;
  } else {
    const perSide = Math.ceil(count / 2);
    longAxis = Math.min(28.5, Math.max(23.5, perSide * 3.1 + 3.0));
    crossAxis = 14.0;
    height = 7.2;
  }

  return dir.dx !== 0
    ? { width: longAxis, depth: crossAxis, height }
    : { width: crossAxis, depth: longAxis, height };
}

function friendshipDimensionsForCount(count, dir = { dx: 0, dz: 1 }) {
  const perSide = Math.ceil((count || 0) / 2);
  let longAxis;
  let crossAxis;
  let height;

  if (count <= 4) {
    longAxis = 12.5; crossAxis = 12.5; height = 6.8;
  } else if (count <= 6) {
    longAxis = 14.5; crossAxis = 13.5; height = 7.0;
  } else {
    longAxis = Math.min(42, perSide * 3.0 + 3.4);
    crossAxis = 13.5;
    height = 7.2;
  }

  return dir.dx !== 0
    ? { width: longAxis, depth: crossAxis, height }
    : { width: crossAxis, depth: longAxis, height };
}

// Winding zigzag pattern: turns east/west so the museum unfolds room-by-room
const DIRECTION_SEQUENCE = [
  { dx: 0, dz: 1, exitWall: 'south' }, // south
  { dx: 1, dz: 0, exitWall: 'east' },  // east
  { dx: 0, dz: 1, exitWall: 'south' }, // south
  { dx: -1, dz: 0, exitWall: 'west' }, // west
];

function roomsOverlap2D(a, b, eps = 0.01) {
  const ox =
    Math.min(a.x + a.w / 2, b.position.x + b.width / 2) -
    Math.max(a.x - a.w / 2, b.position.x - b.width / 2);
  const oz =
    Math.min(a.z + a.d / 2, b.position.z + b.depth / 2) -
    Math.max(a.z - a.d / 2, b.position.z - b.depth / 2);
  return ox > eps && oz > eps;
}

function tryPlaceRoom(prevRoom, dims, dir, placedRooms) {
  let x = prevRoom.position.x;
  let z = prevRoom.position.z;

  if (dir.dx !== 0) {
    x = prevRoom.position.x + dir.dx * (prevRoom.width / 2 + dims.width / 2);
    for (let guard = 0; guard < placedRooms.length + 2; guard++) {
      const candidate = { x, z, w: dims.width, d: dims.depth };
      const blocker = placedRooms.find((r) => roomsOverlap2D(candidate, r));
      if (!blocker) break;
      z = blocker.position.z + blocker.depth / 2 + dims.depth / 2;
    }

    if (placedRooms.some((r) => roomsOverlap2D({ x, z, w: dims.width, d: dims.depth }, r))) {
      return null;
    }

    const overlapMinZ = Math.max(prevRoom.position.z - prevRoom.depth / 2, z - dims.depth / 2);
    const overlapMaxZ = Math.min(prevRoom.position.z + prevRoom.depth / 2, z + dims.depth / 2);
    if (overlapMaxZ - overlapMinZ < MIN_DOORWAY_WALL_CLEAR) {
      return null;
    }

    const doorWorldZ = (overlapMinZ + overlapMaxZ) / 2;
    return { x, z, doorWorldX: null, doorWorldZ };
  }

  z = prevRoom.position.z + prevRoom.depth / 2 + dims.depth / 2;
  const candidate = { x, z, w: dims.width, d: dims.depth };
  if (placedRooms.some((r) => roomsOverlap2D(candidate, r))) {
    return null;
  }

  const overlapMinX = Math.max(prevRoom.position.x - prevRoom.width / 2, x - dims.width / 2);
  const overlapMaxX = Math.min(prevRoom.position.x + prevRoom.width / 2, x + dims.width / 2);
  if (overlapMaxX - overlapMinX < MIN_DOORWAY_WALL_CLEAR) {
    return null;
  }

  const doorWorldX = (overlapMinX + overlapMaxX) / 2;
  return { x, z, doorWorldX, doorWorldZ: null };
}

function connectRooms(prevRoom, nextRoom, dir, placement) {
  const entryWall = oppositeWall(dir.exitWall);

  const prevDoorPos = (dir.exitWall === 'north' || dir.exitWall === 'south')
    ? placement.doorWorldX - (prevRoom.position.x - prevRoom.width / 2)
    : placement.doorWorldZ - (prevRoom.position.z - prevRoom.depth / 2);

  const nextDoorPos = (entryWall === 'north' || entryWall === 'south')
    ? placement.doorWorldX - (nextRoom.position.x - nextRoom.width / 2)
    : placement.doorWorldZ - (nextRoom.position.z - nextRoom.depth / 2);

  prevRoom.doorways.push({
    wall: dir.exitWall,
    position: prevDoorPos,
    width: DOORWAY_WIDTH,
    height: DOORWAY_HEIGHT,
  });

  nextRoom.doorways.push({
    wall: entryWall,
    position: nextDoorPos,
    width: DOORWAY_WIDTH,
    height: DOORWAY_HEIGHT,
  });

  nextRoom.entryWall = entryWall;
  nextRoom.entryDoorOffset = (entryWall === 'north' || entryWall === 'south')
    ? nextDoorPos - nextRoom.width / 2
    : nextDoorPos - nextRoom.depth / 2;
  nextRoom.farWall = oppositeWall(entryWall);

  // Record exit doorway metadata so the NEXT chapter's name board mounts OUTSIDE its room
  // (on the previous room's wall directly above the doorway leading into it).
  prevRoom.exitWall = dir.exitWall;
  prevRoom.exitDoorOffset = (dir.exitWall === 'north' || dir.exitWall === 'south')
    ? prevDoorPos - prevRoom.width / 2
    : prevDoorPos - prevRoom.depth / 2;
  prevRoom.nextRoom = {
    type: nextRoom.type,
    section: nextRoom.section,
    partIndex: nextRoom.partIndex || 0,
    totalParts: nextRoom.totalParts || 1,
  };

  if (nextRoom.type === 'friendship') {
    prevRoom.friendshipDoorWall = dir.exitWall;
    prevRoom.friendshipDoorOffset = prevRoom.exitDoorOffset;
  }
}

function buildLayoutFromRoomPlans(roomPlans) {
  const foyer = {
    type: 'foyer',
    width: FOYER_WIDTH,
    depth: FOYER_DEPTH,
    height: FOYER_HEIGHT,
    position: { x: 0, z: 0 },
    doorways: [],
    photoSlots: 0,
    photos: [],
    section: null,
  };

  const rooms = [foyer];

  for (let i = 0; i < roomPlans.length; i++) {
    const plan = roomPlans[i];
    const prevRoom = rooms[rooms.length - 1];

    const preferred = DIRECTION_SEQUENCE[i % DIRECTION_SEQUENCE.length];
    const fallbackOrder = [preferred, DIRECTION_SEQUENCE[0], DIRECTION_SEQUENCE[1], DIRECTION_SEQUENCE[3]];

    let chosenDir = null;
    let chosenPlacement = null;
    let chosenDims = null;
    for (const candidateDir of fallbackOrder) {
      const dims = plan.type === 'friendship'
        ? friendshipDimensionsForCount(plan.photoSlots, candidateDir)
        : (plan.dims || dimensionsForCount(plan.photoSlots, candidateDir));
      const p = tryPlaceRoom(prevRoom, dims, candidateDir, rooms);
      if (p) {
        chosenDir = candidateDir;
        chosenPlacement = p;
        chosenDims = dims;
        break;
      }
    }

    if (!chosenPlacement) {
      chosenDir = DIRECTION_SEQUENCE[0];
      chosenDims = plan.type === 'friendship'
        ? friendshipDimensionsForCount(plan.photoSlots, chosenDir)
        : (plan.dims || dimensionsForCount(plan.photoSlots, chosenDir));
      const maxZ = Math.max(...rooms.map((r) => r.position.z + r.depth / 2));
      chosenPlacement = {
        x: prevRoom.position.x,
        z: maxZ + chosenDims.depth / 2,
        doorWorldX: prevRoom.position.x,
        doorWorldZ: null,
      };
    }

    const room = {
      type: plan.type || 'gallery',
      width: chosenDims.width,
      depth: chosenDims.depth,
      height: chosenDims.height,
      position: { x: chosenPlacement.x, z: chosenPlacement.z },
      doorways: [],
      photoSlots: plan.photoSlots,
      photos: plan.photos || [],
      section: plan.section || null,
      partIndex: plan.partIndex || 0,
      totalParts: plan.totalParts || 1,
      entryWall: null,
      entryDoorOffset: 0,
      farWall: null,
    };

    connectRooms(prevRoom, room, chosenDir, chosenPlacement);
    rooms.push(room);
  }

  return { rooms };
}

/**
 * Backward-compatible numeric layout computation.
 */
export function computeLayout(photoCount) {
  if (!photoCount || photoCount <= 0) {
    return buildLayoutFromRoomPlans([]);
  }

  const galleryCount = Math.ceil(photoCount / FRAMES_PER_ROOM);
  let remaining = photoCount;
  const plans = [];

  for (let i = 0; i < galleryCount; i++) {
    const slots = Math.min(remaining, FRAMES_PER_ROOM);
    plans.push({
      type: 'gallery',
      photoSlots: slots,
      dims: { width: GALLERY_WIDTH, depth: GALLERY_DEPTH, height: GALLERY_HEIGHT },
    });
    remaining -= slots;
  }

  return buildLayoutFromRoomPlans(plans);
}

/**
 * Split photos evenly across balanced rooms (e.g. 44 -> 15 + 15 + 14 instead of 16 + 16 + 12).
 */
function splitEvenly(photos, maxPerRoom) {
  const numRooms = Math.ceil(photos.length / maxPerRoom);
  const base = Math.floor(photos.length / numRooms);
  const extra = photos.length % numRooms;
  const chunks = [];
  let cursor = 0;
  for (let i = 0; i < numRooms; i++) {
    const size = base + (i < extra ? 1 : 0);
    chunks.push(photos.slice(cursor, cursor + size));
    cursor += size;
  }
  return chunks;
}

/**
 * Dynamic, section-aware winding zigzag museum layout.
 * - Balanced spacious rooms (up to 16 photos per hall).
 * - Guaranteed zero 2D overlap between ANY pair of rooms.
 * - Always places the special "Our Personal Memories" room at the far end.
 */
export function computeLayoutFromPhotos(photos, { includeFriendshipRoom = true } = {}) {
  const allPhotos = photos || [];
  const groups = groupLifePhotosBySection(allPhotos);
  const plans = [];

  for (const { section, photos: secPhotos } of groups) {
    const chunks = splitEvenly(secPhotos, FRAMES_PER_ROOM);
    for (let part = 0; part < chunks.length; part++) {
      plans.push({
        type: 'gallery',
        photoSlots: chunks[part].length,
        photos: chunks[part],
        section,
        partIndex: part,
        totalParts: chunks.length,
      });
    }
  }

  if (includeFriendshipRoom) {
    const friendPhotos = getFriendshipPhotos(allPhotos);
    plans.push({
      type: 'friendship',
      photoSlots: friendPhotos.length,
      photos: friendPhotos,
      section: { id: 'friendship', title: 'Our Personal Memories' },
    });
  }

  return buildLayoutFromRoomPlans(plans);
}

export {
  FRAMES_PER_ROOM,
  GALLERY_WIDTH,
  GALLERY_DEPTH,
  GALLERY_HEIGHT,
  FOYER_WIDTH,
  FOYER_DEPTH,
  FOYER_HEIGHT,
  DOORWAY_WIDTH,
  DOORWAY_HEIGHT,
  dimensionsForCount,
};
