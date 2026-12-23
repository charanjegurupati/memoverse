/**
 * Default museum narrative copy & editable settings.
 * Shared across local fallback mode and Vercel Blob cloud mode.
 */

export const DEFAULT_MUSEUM_SETTINGS = {
  entranceTitle: 'A Journey Through Your Life',
  entranceSubtitle: 'Every picture holds a memory. Every memory tells a story.',
  friendshipRoomTitle: 'Our Personal Memories',
  friendshipRoomSubtitle: 'The moments we will always carry',
  friendshipCaptions: [
    'The moments we will never forget.',
    'The memories that made us laugh.',
    'The crazy moments.',
    'The days that brought us closer.',
    'The memories we will always carry.',
  ],
  finalMessageBody:
    'Our journey may take us to different places, and time may change many things, but one thing will always remain the same.',
  finalMessageHighlight: 'Our bond stays until our last breath.',
  birthdayGreeting: 'Happy Birthday, My Friend ❤️',
};

const STORAGE_KEY = 'personal-museum-settings-v1';

export function normalizeSettings(raw = {}) {
  const captions = Array.isArray(raw.friendshipCaptions)
    ? raw.friendshipCaptions.map((c) => String(c || '').trim()).filter(Boolean)
    : DEFAULT_MUSEUM_SETTINGS.friendshipCaptions;

  return {
    entranceTitle: (raw.entranceTitle || DEFAULT_MUSEUM_SETTINGS.entranceTitle).trim(),
    entranceSubtitle: (raw.entranceSubtitle || DEFAULT_MUSEUM_SETTINGS.entranceSubtitle).trim(),
    friendshipRoomTitle: (raw.friendshipRoomTitle || DEFAULT_MUSEUM_SETTINGS.friendshipRoomTitle).trim(),
    friendshipRoomSubtitle: (raw.friendshipRoomSubtitle || DEFAULT_MUSEUM_SETTINGS.friendshipRoomSubtitle).trim(),
    friendshipCaptions: captions.length > 0 ? captions : [...DEFAULT_MUSEUM_SETTINGS.friendshipCaptions],
    finalMessageBody: (raw.finalMessageBody || DEFAULT_MUSEUM_SETTINGS.finalMessageBody).trim(),
    finalMessageHighlight: (raw.finalMessageHighlight || DEFAULT_MUSEUM_SETTINGS.finalMessageHighlight).trim(),
    birthdayGreeting: (raw.birthdayGreeting || DEFAULT_MUSEUM_SETTINGS.birthdayGreeting).trim(),
  };
}

export function loadLocalSettings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return normalizeSettings();
    return normalizeSettings(JSON.parse(raw));
  } catch {
    return normalizeSettings();
  }
}

export function saveLocalSettings(patch) {
  const merged = normalizeSettings({ ...loadLocalSettings(), ...patch });
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
  } catch {
    // Ignore storage quota errors
  }
  return merged;
}
