import { describe, it, expect } from 'vitest';
import { computeLayout, computeLayoutFromPhotos } from './layout.js';

describe('computeLayout', () => {
  it('should return just a foyer for 0 photos', () => {
    const layout = computeLayout(0);
    expect(layout.rooms).toHaveLength(1);
    expect(layout.rooms[0].type).toBe('foyer');
  });

  it('should create 1 gallery room for a small number of photos', () => {
    const layout = computeLayout(5);
    expect(layout.rooms).toHaveLength(2); // foyer + 1 gallery
    expect(layout.rooms[1].type).toBe('gallery');
    expect(layout.rooms[1].photoSlots).toBe(5);
  });

  it('should create multiple gallery rooms when photos exceed capacity', () => {
    const layout = computeLayout(20);
    expect(layout.rooms.length).toBeGreaterThan(2);
    const totalSlots = layout.rooms
      .filter((r) => r.type === 'gallery')
      .reduce((sum, r) => sum + r.photoSlots, 0);
    expect(totalSlots).toBeGreaterThanOrEqual(20);
  });

  it('should connect rooms with doorways', () => {
    const layout = computeLayout(10);
    for (let i = 0; i < layout.rooms.length - 1; i++) {
      const room = layout.rooms[i];
      expect(room.doorways.length).toBeGreaterThanOrEqual(1);
    }
  });

  it('should position rooms so they do not overlap', () => {
    const layout = computeLayout(40);
    for (let i = 0; i < layout.rooms.length; i++) {
      for (let j = i + 1; j < layout.rooms.length; j++) {
        const a = layout.rooms[i];
        const b = layout.rooms[j];
        // Check no center overlap (rooms are on a grid)
        const samePos = a.position.x === b.position.x && a.position.z === b.position.z;
        expect(samePos).toBe(false);
      }
    }
  });
});

describe('computeLayoutFromPhotos', () => {
  it('avoids empty sections, scales room size to photo count, and appends friendship room', () => {
    const few = [
      { id: 1, name: 'c1.jpg', section: 'childhood', year: 2004 },
      { id: 2, name: 'c2.jpg', section: 'childhood', year: 2006 },
    ];
    const layoutFew = computeLayoutFromPhotos(few);
    expect(layoutFew.rooms).toHaveLength(3); // foyer + 1 compact childhood room + friendship room
    expect(layoutFew.rooms[1].section.id).toBe('childhood');
    expect(layoutFew.rooms[1].width).toBeLessThan(14);
    expect(layoutFew.rooms[2].type).toBe('friendship');
    expect(layoutFew.rooms[2].farWall).not.toBe(layoutFew.rooms[2].entryWall);
  });

  it('splits large sections evenly across spacious rooms (up to 16) and keeps doorways aligned', () => {
    const many = Array.from({ length: 20 }, (_, i) => ({
      id: i + 1,
      name: `school-${i}.jpg`,
      section: 'school',
      year: 2008 + i,
    }));
    const layout = computeLayoutFromPhotos(many);
    expect(layout.rooms).toHaveLength(4); // foyer + 2 school rooms (10 + 10) + friendship room
    expect(layout.rooms[1].photos).toHaveLength(10);
    expect(layout.rooms[2].photos).toHaveLength(10);
    expect(layout.rooms[1].totalParts).toBe(2);
    expect(layout.rooms[2].partIndex).toBe(1);
    expect(layout.rooms[3].type).toBe('friendship');
    expect(layout.rooms[2].friendshipDoorWall).toBeDefined();

    // Check adjacent doorways touch in world space
    for (let i = 0; i < layout.rooms.length - 1; i++) {
      const a = layout.rooms[i];
      const b = layout.rooms[i + 1];
      const touchX = Math.abs(Math.abs(b.position.x - a.position.x) - (a.width / 2 + b.width / 2)) < 0.001;
      const touchZ = Math.abs(Math.abs(b.position.z - a.position.z) - (a.depth / 2 + b.depth / 2)) < 0.001;
      expect(touchX || touchZ).toBe(true);
    }
  });

  it('lays out all 94 real chapter photos (Childhood -> Family -> Sister -> College -> Friendship) with zero overlap', () => {
    const make = (prefix, count, section, collection = 'life') =>
      Array.from({ length: count }, (_, i) => ({
        id: `${prefix}-${String(i + 1).padStart(2, '0')}`,
        section,
        collection,
        width: 960,
        height: 720,
      }));
    const all94 = [
      ...make('childhood', 2, 'childhood'),
      ...make('family', 44, 'family'),
      ...make('sister', 16, 'sister'),
      ...make('college', 12, 'college'),
      ...make('friendship', 20, 'friendship', 'friendship'),
    ];
    const layout = computeLayoutFromPhotos(all94);
    const chapterSequence = layout.rooms
      .filter((r) => r.type === 'gallery')
      .map((r) => `${r.section.roman}:${r.section.id}:${r.photos.length}`);
    expect(chapterSequence).toEqual([
      'I:childhood:2',
      'II:family:15',
      'II:family:15',
      'II:family:14',
      'III:sister:16',
      'IV:college:12',
    ]);
    const totalPlaced = layout.rooms.reduce((s, r) => s + r.photos.length, 0);
    expect(totalPlaced).toBe(94);

    // Zero 2D overlap across all 8 rooms
    for (let i = 0; i < layout.rooms.length; i++) {
      for (let j = i + 1; j < layout.rooms.length; j++) {
        const a = layout.rooms[i];
        const b = layout.rooms[j];
        const ox = Math.min(a.position.x + a.width / 2, b.position.x + b.width / 2) -
          Math.max(a.position.x - a.width / 2, b.position.x - b.width / 2);
        const oz = Math.min(a.position.z + a.depth / 2, b.position.z + b.depth / 2) -
          Math.max(a.position.z - a.depth / 2, b.position.z - b.depth / 2);
        expect(ox > 0.001 && oz > 0.001).toBe(false);
      }
    }
  });

  it('never overlaps any pair of room rectangles across different photo counts', () => {
    for (const count of [0, 1, 2, 3, 5, 8, 12, 20]) {
      const photos = Array.from({ length: count }, (_, i) => ({
        id: i + 1,
        section: i < 4 ? 'childhood' : i < 10 ? 'school' : 'college',
        year: 2005 + i,
      }));
      const layout = computeLayoutFromPhotos(photos);

      for (let i = 0; i < layout.rooms.length; i++) {
        for (let j = i + 1; j < layout.rooms.length; j++) {
          const a = layout.rooms[i];
          const b = layout.rooms[j];
          const overlapX =
            Math.min(a.position.x + a.width / 2, b.position.x + b.width / 2) -
            Math.max(a.position.x - a.width / 2, b.position.x - b.width / 2);
          const overlapZ =
            Math.min(a.position.z + a.depth / 2, b.position.z + b.depth / 2) -
            Math.max(a.position.z - a.depth / 2, b.position.z - b.depth / 2);
          expect(overlapX > 0.001 && overlapZ > 0.001).toBe(false);
        }
      }
    }
  });

  it('uses winding zigzag turns (not a straight line) and aligns every doorway in world space', () => {
    const photos = Array.from({ length: 12 }, (_, i) => ({
      id: i + 1,
      section: i < 4 ? 'childhood' : i < 8 ? 'school' : 'college',
      year: 2005 + i,
    }));
    const layout = computeLayoutFromPhotos(photos);
    const xValues = new Set(layout.rooms.map((r) => r.position.x));
    expect(xValues.size).toBeGreaterThan(1);

    // Verify connecting doorways match at the exact same world coordinate
    const doorWorldCoord = (room, dw) => {
      if (dw.wall === 'north') return { x: room.position.x - room.width / 2 + dw.position, z: room.position.z - room.depth / 2 };
      if (dw.wall === 'south') return { x: room.position.x - room.width / 2 + dw.position, z: room.position.z + room.depth / 2 };
      if (dw.wall === 'west')  return { x: room.position.x - room.width / 2, z: room.position.z - room.depth / 2 + dw.position };
      return { x: room.position.x + room.width / 2, z: room.position.z - room.depth / 2 + dw.position };
    };

    for (let i = 0; i < layout.rooms.length - 1; i++) {
      const a = layout.rooms[i];
      const b = layout.rooms[i + 1];
      const matched = a.doorways.some((da) => {
        const pa = doorWorldCoord(a, da);
        return b.doorways.some((db) => {
          const pb = doorWorldCoord(b, db);
          return Math.abs(pa.x - pb.x) < 0.01 && Math.abs(pa.z - pb.z) < 0.01;
        });
      });
      expect(matched).toBe(true);
    }
  });

  it('elongates the friendship hall smoothly when holding 20 personal memories', () => {
    const photos = Array.from({ length: 20 }, (_, i) => ({
      id: `friendship-${String(i + 1).padStart(2, '0')}`,
      collection: 'friendship',
      section: 'friendship',
      width: 1000,
      height: 1000,
    }));
    const layout = computeLayoutFromPhotos(photos);
    const fRoom = layout.rooms.find((r) => r.type === 'friendship');
    expect(fRoom).toBeDefined();
    expect(fRoom.photos).toHaveLength(20);
    const longSide = Math.max(fRoom.width, fRoom.depth);
    expect(longSide).toBeGreaterThanOrEqual(30);
    // Zero overlap with foyer
    const foyer = layout.rooms[0];
    const ox = Math.min(foyer.position.x + foyer.width / 2, fRoom.position.x + fRoom.width / 2) -
      Math.max(foyer.position.x - foyer.width / 2, fRoom.position.x - fRoom.width / 2);
    const oz = Math.min(foyer.position.z + foyer.depth / 2, fRoom.position.z + fRoom.depth / 2) -
      Math.max(foyer.position.z - foyer.depth / 2, fRoom.position.z - fRoom.depth / 2);
    expect(ox > 0.001 && oz > 0.001).toBe(false);
  });
});
