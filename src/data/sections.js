/**
 * Flexible life-journey section definitions and chronological sorting helpers.
 * Age is NEVER guessed from appearance — only explicit year/age/order supplied by the user is used.
 */

export const LIFE_SECTIONS = [
  { id: 'childhood',  roman: 'I',    title: 'Childhood Memories',      subtitle: 'Where every bright story began' },
  { id: 'family',     roman: 'II',   title: 'Family Memories',         subtitle: 'The love and warmth that raised you' },
  { id: 'sister',     roman: 'III',  title: 'Bond With Sister',        subtitle: 'Forever your first friend and biggest cheerleader' },
  { id: 'school',     roman: 'IV',   title: 'School Days',             subtitle: 'Early lessons, laughter, and first adventures' },
  { id: 'teenage',    roman: 'V',    title: 'Teenage Years',           subtitle: 'Finding your voice and chasing big dreams' },
  { id: 'growing-up', roman: 'VI',   title: 'Growing Up',              subtitle: 'Moments that shaped who you are' },
  { id: 'college',    roman: 'VII',  title: 'College Life',            subtitle: 'New horizons and unforgettable nights' },
  { id: 'recent',     roman: 'VIII', title: 'Recent Memories',         subtitle: 'Chapters written closer to today' },
  { id: 'today',      roman: 'IX',   title: 'The Person You Are Today', subtitle: 'Celebrating every step that led you here' },
];

export const FRIENDSHIP_SECTION = {
  id: 'friendship',
  title: 'Our Personal Memories',
  subtitle: 'The moments we will always carry',
};

export const GENERAL_SECTION = {
  id: 'general',
  roman: '',
  title: 'Life Journey Gallery',
  subtitle: 'Treasured photographs along the way',
};

const ROMAN_NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
const SECTION_MAP = new Map(LIFE_SECTIONS.map((s) => [s.id, s]));
const SECTION_ORDER = new Map(LIFE_SECTIONS.map((s, idx) => [s.id, idx]));

export function getSectionById(id) {
  if (id === FRIENDSHIP_SECTION.id) return FRIENDSHIP_SECTION;
  if (!id || id === 'general') return GENERAL_SECTION;
  return SECTION_MAP.get(id) || GENERAL_SECTION;
}

function parseOptionalNumber(val) {
  if (val === null || val === undefined || val === '') return null;
  const num = Number(val);
  return Number.isFinite(num) ? num : null;
}

/**
 * Sort photographs chronologically using only explicit metadata:
 * 1. Explicit year ascending (missing years go after dated photos)
 * 2. Explicit age ascending (missing ages go after aged photos)
 * 3. Explicit manual order ascending
 * 4. Added timestamp / id ascending
 */
export function sortPhotosChronologically(photos) {
  return [...photos].sort((a, b) => {
    const ya = parseOptionalNumber(a.year);
    const yb = parseOptionalNumber(b.year);
    if (ya !== null && yb !== null && ya !== yb) return ya - yb;
    if (ya !== null && yb === null) return -1;
    if (ya === null && yb !== null) return 1;

    const aa = parseOptionalNumber(a.age);
    const ab = parseOptionalNumber(b.age);
    if (aa !== null && ab !== null && aa !== ab) return aa - ab;
    if (aa !== null && ab === null) return -1;
    if (aa === null && ab !== null) return 1;

    const oa = parseOptionalNumber(a.order);
    const ob = parseOptionalNumber(b.order);
    if (oa !== null && ob !== null && oa !== ob) return oa - ob;
    if (oa !== null && ob === null) return -1;
    if (oa === null && ob !== null) return 1;

    const ta = a.addedAt || 0;
    const tb = b.addedAt || 0;
    if (ta !== tb) return ta - tb;

    return String(a.id || '').localeCompare(String(b.id || ''));
  });
}

/**
 * Group life-journey photographs strictly into non-empty sections in stage order,
 * assigning clean sequential Roman chapter numbers (I, II, III, IV...) with zero gaps.
 */
export function groupLifePhotosBySection(photos) {
  const lifePhotos = photos.filter(
    (p) => p.collection !== 'friendship' && p.section !== 'friendship'
  );

  if (lifePhotos.length === 0) return [];

  const buckets = new Map();
  for (const photo of lifePhotos) {
    const secId = SECTION_MAP.has(photo.section) ? photo.section : 'general';
    if (!buckets.has(secId)) buckets.set(secId, []);
    buckets.get(secId).push(photo);
  }

  const orderedIds = [...buckets.keys()].sort((a, b) => {
    const ia = SECTION_ORDER.has(a) ? SECTION_ORDER.get(a) : 999;
    const ib = SECTION_ORDER.has(b) ? SECTION_ORDER.get(b) : 999;
    return ia - ib;
  });

  return orderedIds.map((id, idx) => {
    const base = getSectionById(id);
    return {
      section: {
        ...base,
        roman: base.id === 'general' ? '' : (ROMAN_NUMERALS[idx] || String(idx + 1)),
      },
      photos: sortPhotosChronologically(buckets.get(id)),
    };
  });
}

/**
 * Filter and sort friendship room photographs.
 */
export function getFriendshipPhotos(photos) {
  return sortPhotosChronologically(
    photos.filter((p) => p.collection === 'friendship' || p.section === 'friendship')
  );
}

/**
 * Format a compact display subtitle for year and/or age.
 */
export function formatPhotoDateAge(photo) {
  const parts = [];
  if (photo?.year !== undefined && photo?.year !== null && String(photo.year).trim() !== '') {
    parts.push(String(photo.year).trim());
  }
  if (photo?.age !== undefined && photo?.age !== null && String(photo.age).trim() !== '') {
    const raw = String(photo.age).trim();
    parts.push(/age/i.test(raw) ? raw : `Age ${raw}`);
  }
  return parts.join('  ·  ');
}
