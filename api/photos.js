import { requireAdmin } from './_lib/auth.js';
import {
  isBlobConfigured,
  readManifest,
  writeManifest,
  uploadImageBlob,
  deleteImageBlob,
  readJsonBody,
} from './_lib/store.js';

export default async function handler(req, res) {
  if (!isBlobConfigured()) {
    return res.status(503).json({ error: 'Shared cloud storage is not configured.' });
  }

  if (req.method === 'GET') {
    try {
      const manifest = await readManifest();
      res.setHeader('Cache-Control', 'no-store');
      return res.status(200).json({ photos: manifest.photos });
    } catch (err) {
      console.error('GET /api/photos error:', err);
      return res.status(500).json({ error: 'Failed to load museum photos.' });
    }
  }

  // All mutating operations strictly require an authenticated administrator
  if (!requireAdmin(req, res)) return;

  try {
    if (req.method === 'POST') {
      const body = await readJsonBody(req);
      const { id, url } = await uploadImageBlob(body.dataUrl, body.name);
      const manifest = await readManifest();

      const photo = {
        id,
        url,
        name: String(body.name || 'memory.jpg').slice(0, 120),
        width: Number(body.width) || 1200,
        height: Number(body.height) || 900,
        caption: String(body.caption || '').slice(0, 180),
        year: String(body.year || '').slice(0, 20),
        age: String(body.age || '').slice(0, 20),
        description: String(body.description || '').slice(0, 600),
        section: String(body.section || 'general'),
        collection: body.collection === 'friendship' ? 'friendship' : 'life',
        order: body.order ?? manifest.photos.length + 1,
        addedAt: Date.now(),
      };

      manifest.photos.push(photo);
      await writeManifest(manifest);
      return res.status(201).json({ photo });
    }

    if (req.method === 'PUT') {
      const body = await readJsonBody(req);
      const manifest = await readManifest();

      // Batch reorder mode
      if (Array.isArray(body.reorder)) {
        const orderMap = new Map(body.reorder.map((id, idx) => [String(id), idx + 1]));
        manifest.photos = manifest.photos.map((p) =>
          orderMap.has(String(p.id)) ? { ...p, order: orderMap.get(String(p.id)) } : p
        );
        await writeManifest(manifest);
        return res.status(200).json({ ok: true });
      }

      const idx = manifest.photos.findIndex((p) => String(p.id) === String(body.id));
      if (idx === -1) return res.status(404).json({ error: 'Photograph not found.' });

      const current = manifest.photos[idx];
      let newUrl = current.url;
      let oldUrlToDelete = null;

      if (body.dataUrl) {
        const uploaded = await uploadImageBlob(body.dataUrl, body.name || current.name);
        oldUrlToDelete = current.url;
        newUrl = uploaded.url;
      }

      const updated = {
        ...current,
        url: newUrl,
        name: body.name !== undefined ? String(body.name).slice(0, 120) : current.name,
        width: body.width !== undefined ? Number(body.width) || current.width : current.width,
        height: body.height !== undefined ? Number(body.height) || current.height : current.height,
        caption: body.caption !== undefined ? String(body.caption).slice(0, 180) : current.caption,
        year: body.year !== undefined ? String(body.year).slice(0, 20) : current.year,
        age: body.age !== undefined ? String(body.age).slice(0, 20) : current.age,
        description: body.description !== undefined ? String(body.description).slice(0, 600) : current.description,
        section: body.section !== undefined ? String(body.section) : current.section,
        collection: body.collection !== undefined
          ? (body.collection === 'friendship' ? 'friendship' : 'life')
          : current.collection,
        order: body.order !== undefined ? body.order : current.order,
      };

      manifest.photos[idx] = updated;
      await writeManifest(manifest);
      if (oldUrlToDelete) await deleteImageBlob(oldUrlToDelete);

      return res.status(200).json({ photo: updated });
    }

    if (req.method === 'DELETE') {
      const id = req.query?.id || new URL(req.url, 'http://localhost').searchParams.get('id');
      if (!id) return res.status(400).json({ error: 'Missing photograph id.' });

      const manifest = await readManifest();
      const target = manifest.photos.find((p) => String(p.id) === String(id));
      if (!target) return res.status(404).json({ error: 'Photograph not found.' });

      manifest.photos = manifest.photos.filter((p) => String(p.id) !== String(id));
      await writeManifest(manifest);
      await deleteImageBlob(target.url);

      return res.status(200).json({ ok: true });
    }

    return res.status(405).json({ error: 'Method not allowed.' });
  } catch (err) {
    console.error(`${req.method} /api/photos error:`, err);
    return res.status(500).json({ error: err.message || 'Server error.' });
  }
}
