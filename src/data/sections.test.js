import { describe, it, expect } from 'vitest';
import {
  sortPhotosChronologically,
  groupLifePhotosBySection,
  getFriendshipPhotos,
  formatPhotoDateAge,
} from './sections.js';

describe('sections & chronological sorting', () => {
  it('sorts strictly by explicit year, then age, then order without guessing missing values', () => {
    const photos = [
      { id: 1, name: 'no-meta-a.jpg', addedAt: 10 },
      { id: 2, name: 'y2015.jpg', year: 2015, addedAt: 20 },
      { id: 3, name: 'y2005-b.jpg', year: 2005, age: 8, addedAt: 30 },
      { id: 4, name: 'y2005-a.jpg', year: 2005, age: 7, addedAt: 40 },
      { id: 5, name: 'age-only.jpg', age: 12, addedAt: 50 },
    ];

    const sorted = sortPhotosChronologically(photos);
    expect(sorted.map((p) => p.name)).toEqual([
      'y2005-a.jpg',
      'y2005-b.jpg',
      'y2015.jpg',
      'age-only.jpg',
      'no-meta-a.jpg',
    ]);
  });

  it('groups only non-empty life sections and excludes friendship photos', () => {
    const photos = [
      { id: 1, name: 'college.jpg', section: 'college', year: 2020 },
      { id: 2, name: 'child.jpg', section: 'childhood', year: 2005 },
      { id: 3, name: 'bff.jpg', collection: 'friendship', caption: 'Road trip' },
      { id: 4, name: 'unassigned.jpg' },
    ];

    const groups = groupLifePhotosBySection(photos);
    expect(groups.map((g) => g.section.id)).toEqual(['childhood', 'college', 'general']);

    const friends = getFriendshipPhotos(photos);
    expect(friends).toHaveLength(1);
    expect(friends[0].name).toBe('bff.jpg');
  });

  it('formats year and age subtitle cleanly', () => {
    expect(formatPhotoDateAge({ year: 2008, age: 10 })).toBe('2008  ·  Age 10');
    expect(formatPhotoDateAge({ year: 2012 })).toBe('2012');
    expect(formatPhotoDateAge({ age: 'Age 16' })).toBe('Age 16');
    expect(formatPhotoDateAge({})).toBe('');
  });
});
