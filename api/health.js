import { isBlobConfigured } from './_lib/store.js';
import { isAuthConfigured } from './_lib/auth.js';

export default function handler(req, res) {
  const blobReady = isBlobConfigured();
  const authReady = isAuthConfigured();
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({
    mode: blobReady ? 'cloud' : 'local',
    configured: blobReady,
    authConfigured: authReady,
  });
}
