import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  verifyPassword,
  createSessionToken,
  verifySessionToken,
  parseCookies,
} from '../../api/_lib/auth.js';

describe('server admin auth helpers', () => {
  const prevPass = process.env.ADMIN_PASSWORD;
  const prevSecret = process.env.ADMIN_SESSION_SECRET;

  beforeEach(() => {
    process.env.ADMIN_PASSWORD = 'super-secret-birthday-pass';
    process.env.ADMIN_SESSION_SECRET = 'signing-secret-12345';
  });

  afterEach(() => {
    process.env.ADMIN_PASSWORD = prevPass;
    process.env.ADMIN_SESSION_SECRET = prevSecret;
  });

  it('verifies passwords in constant time', () => {
    expect(verifyPassword('super-secret-birthday-pass')).toBe(true);
    expect(verifyPassword('wrong-password')).toBe(false);
    expect(verifyPassword('')).toBe(false);
  });

  it('signs and verifies valid session tokens and rejects tampered tokens', () => {
    const token = createSessionToken();
    expect(verifySessionToken(token)).toBe(true);
    expect(verifySessionToken(token + 'x')).toBe(false);
    expect(verifySessionToken('invalid.token')).toBe(false);
  });

  it('parses cookie headers safely', () => {
    const parsed = parseCookies('a=1; museum_admin_session=abc%2Edef; b=hello');
    expect(parsed.museum_admin_session).toBe('abc.def');
    expect(parsed.a).toBe('1');
  });
});
