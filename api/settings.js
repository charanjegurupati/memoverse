import { requireAdmin } from './_lib/auth.js';
import { isBlobConfigured, readManifest, writeManifest, readJsonBody } from './_lib/store.js';

export default async function handler(req, res) {
  if (!isBlobConfigured()) {
    return res.status(503).json({ error: 'Shared cloud storage is not configured.' });
  }

  if (req.method === 'GET') {
    try {
      const manifest = await readManifest();
      res.setHeader('Cache-Control', 'no-store');
      return res.status(200).json({ settings: manifest.settings });
    } catch (err) {
      console.error('GET /api/settings error:', err);
      return res.status(500).json({ error: 'Failed to load museum settings.' });
    }
  }

  if (!requireAdmin(req, res)) return;

  if (req.method === 'PUT') {
    try {
      const patch = await readJsonBody(req);
      const manifest = await readManifest();
      const captions = Array.isArray(patch.friendshipCaptions)
        ? patch.friendshipCaptions.map((c) => String(c || '').trim()).filter(Boolean).slice(0, 12)
        : manifest.settings.friendshipCaptions;

      manifest.settings = {
        ...manifest.settings,
        entranceTitle: patch.entranceTitle !== undefined
          ? String(patch.entranceTitle).slice(0, 120)
          : manifest.settings.entranceTitle,
        entranceSubtitle: patch.entranceSubtitle !== undefined
          ? String(patch.entranceSubtitle).slice(0, 200)
          : manifest.settings.entranceSubtitle,
        friendshipRoomTitle: patch.friendshipRoomTitle !== undefined
          ? String(patch.friendshipRoomTitle).slice(0, 100)
          : manifest.settings.friendshipRoomTitle,
        friendshipRoomSubtitle: patch.friendshipRoomSubtitle !== undefined
          ? String(patch.friendshipRoomSubtitle).slice(0, 200)
          : manifest.settings.friendshipRoomSubtitle,
        friendshipCaptions: captions,
        finalMessageBody: patch.finalMessageBody !== undefined
          ? String(patch.finalMessageBody).slice(0, 600)
          : manifest.settings.finalMessageBody,
        finalMessageHighlight: patch.finalMessageHighlight !== undefined
          ? String(patch.finalMessageHighlight).slice(0, 220)
          : manifest.settings.finalMessageHighlight,
        birthdayGreeting: patch.birthdayGreeting !== undefined
          ? String(patch.birthdayGreeting).slice(0, 140)
          : manifest.settings.birthdayGreeting,
      };

      await writeManifest(manifest);
      return res.status(200).json({ settings: manifest.settings });
    } catch (err) {
      console.error('PUT /api/settings error:', err);
      return res.status(500).json({ error: err.message || 'Failed to save museum settings.' });
    }
  }

  return res.status(405).json({ error: 'Method not allowed.' });
}
