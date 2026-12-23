import {
  isAuthConfigured,
  isAdminRequest,
  verifyPassword,
  createSessionToken,
  setSessionCookie,
  clearSessionCookie,
} from './_lib/auth.js';
import { readJsonBody } from './_lib/store.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'GET') {
    return res.status(200).json({
      authenticated: isAdminRequest(req),
      authConfigured: isAuthConfigured(),
    });
  }

  if (req.method === 'POST') {
    if (!isAuthConfigured()) {
      return res.status(503).json({
        error: 'Set ADMIN_PASSWORD in your Vercel environment variables to enable admin login.',
      });
    }

    try {
      const body = await readJsonBody(req);
      if (!verifyPassword(body?.password)) {
        return res.status(401).json({ error: 'Incorrect administrator password.' });
      }
      const token = createSessionToken();
      setSessionCookie(res, token);
      return res.status(200).json({ authenticated: true });
    } catch {
      return res.status(400).json({ error: 'Invalid sign-in request.' });
    }
  }

  if (req.method === 'DELETE') {
    clearSessionCookie(res);
    return res.status(200).json({ authenticated: false });
  }

  return res.status(405).json({ error: 'Method not allowed.' });
}
