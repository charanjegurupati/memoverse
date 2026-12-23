import { groupLifePhotosBySection, getFriendshipPhotos } from '../data/sections.js';

const GALLERY_WIDTH = 14;
const GALLERY_DEPTH = 11;
const GALLERY_HEIGHT = 7;
const FOYER_WIDTH = 18;
const FOYER_DEPTH = 14;
const FOYER_HEIGHT = 9;
const FRAMES_PER_ROOM = 8;
const DOORWAY_WIDTH = 2.8;
const DOORWAY_HEIGHT = 3.8;
const MIN_DOORWAY_WALL_CLEAR = DOORWAY_WIDTH + 1.2; // keeps generous casing clearance on both rooms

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
 * Dynamically size a gallery room based on how many photographs it holds.
 */
function dimensionsForCount(count) {
  if (count <= 2) return { width: 11, depth: 9.5, height: 6.8 };
  if (count <= 4) return { width: 12.5, depth: 10.5, height: 7.0 };
  if (count <= 6) return { width: 14, depth: 11.5, height: 7.0 };
  return { width: 16, depth: 13, height: 7.2 };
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
    // Give every photograph ~3.0m of breathing space along both unbroken side walls
    longAxis = Math.min(42, perSide * 3.0 + 3.4);
    crossAxis = 13.5;
    height = 7.2;
  }

  return dir.dx !== 0
    ? { width: longAxis, depth: crossAxis, height }
    : { width: crossAxis, depth: longAxis, height };
}

// Winding zigzag pattern: turns east/west so the museum unfolds room-by-room
// like a true private gallery instead of one long straight corridor.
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

/**
 * Find a guaranteed non-overlapping world center for the next room along `dir`,
 * plus the aligned doorway coordinate on the shared wall.
 * Returns null if `dir` cannot fit with a clean doorway without overlapping prior rooms.
 */
function tryPlaceRoom(prevRoom, dims, dir, placedRooms) {
  let x = prevRoom.position.x;
  let z = prevRoom.position.z;

  if (dir.dx !== 0) {
    x = prevRoom.position.x + dir.dx * (prevRoom.width / 2 + dims.width / 2);
    // Start aligned with previous room, then push south if ANY existing room overlaps
    // (e.g. when a wide room turns east right below the wide foyer!)
    for (let guard = 0; guard < placedRooms.length + 2; guard++) {
      const candidate = { x, z, w: dims.width, d: dims.depth };
      const blocker = placedRooms.find((r) => roomsOverlap2D(candidate, r));
      if (!blocker) break;
      z = blocker.position.z + blocker.depth / 2 + dims.depth / 2;
    }

    // Double-check no overlap remains
    if (placedRooms.some((r) => roomsOverlap2D({ x, z, w: dims.width, d: dims.depth }, r))) {
      return null;
    }

    // Ensure shared wall along Z has room for a full doorway + framing pilasters
    const overlapMinZ = Math.max(prevRoom.position.z - prevRoom.depth / 2, z - dims.depth / 2);
    const overlapMaxZ = Math.min(prevRoom.position.z + prevRoom.depth / 2, z + dims.depth / 2);
    if (overlapMaxZ - overlapMinZ < MIN_DOORWAY_WALL_CLEAR) {
      return null;
    }

    const doorWorldZ = (overlapMinZ + overlapMaxZ) / 2;
    return { x, z, doorWorldX: null, doorWorldZ };
  }

  // Moving south (positive Z)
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

  // Convert shared world doorway coordinate into each room's local wall coordinate (0..wallLength)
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

  if (nextRoom.type === 'friendship') {
    prevRoom.friendshipDoorWall = dir.exitWall;
    prevRoom.friendshipDoorOffset = (dir.exitWall === 'north' || dir.exitWall === 'south')
      ? prevDoorPos - prevRoom.width / 2
      : prevDoorPos - prevRoom.depth / 2;
  }
}

/**
 * Build a winding zigzag layout with guaranteed zero 2D room overlap and aligned doorways.
 */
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

    // Try the preferred zigzag direction first; fall back cleanly to south if blocked
    const preferred = DIRECTION_SEQUENCE[i % DIRECTION_SEQUENCE.length];
    const fallbackOrder = [preferred, DIRECTION_SEQUENCE[0], DIRECTION_SEQUENCE[1], DIRECTION_SEQUENCE[3]];

    let chosenDir = null;
    let chosenPlacement = null;
    let chosenDims = null;
    for (const candidateDir of fallbackOrder) {
      const dims = plan.type === 'friendship'
        ? friendshipDimensionsForCount(plan.photoSlots, candidateDir)
        : (plan.dims || dimensionsForCount(plan.photoSlots));
      const p = tryPlaceRoom(prevRoom, dims, candidateDir, rooms);
      if (p) {
        chosenDir = candidateDir;
        chosenPlacement = p;
        chosenDims = dims;
        break;
      }
    }

    // Absolute safety fallback: push straight south past the furthest room edge
    if (!chosenPlacement) {
      chosenDir = DIRECTION_SEQUENCE[0];
      chosenDims = plan.type === 'friendship'
        ? friendshipDimensionsForCount(plan.photoSlots, chosenDir)
        : (plan.dims || dimensionsForCount(plan.photoSlots));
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
 * Backward-compatible numeric layout computation used by legacy tests/callers.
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
 * Dynamic, section-aware winding zigzag museum layout.
 * - Winding turns (south -> east -> south -> west) instead of one straight corridor.
 * - Guaranteed zero 2D overlap between ANY pair of rooms regardless of width/depth.
 * - Always places the special "Our Personal Memories" room at the far end.
 */
export function computeLayoutFromPhotos(photos, { includeFriendshipRoom = true } = {}) {
  const allPhotos = photos || [];
  const groups = groupLifePhotosBySection(allPhotos);
  const plans = [];

  for (const { section, photos: secPhotos } of groups) {
    const totalParts = Math.ceil(secPhotos.length / FRAMES_PER_ROOM);
    for (let part = 0; part < totalParts; part++) {
      const slice = secPhotos.slice(part * FRAMES_PER_ROOM, (part + 1) * FRAMES_PER_ROOM);
      plans.push({
        type: 'gallery',
        photoSlots: slice.length,
        photos: slice,
        section,
        partIndex: part,
        totalParts,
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
