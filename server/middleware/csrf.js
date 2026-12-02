import crypto from 'crypto';
import config from '../lib/config.js';

const COOKIE = 'lofti-csrf';
const HEADER = 'x-csrf-token';
// Paths relative to mount point (mounted at /api, so /api/auth/login becomes /auth/login)
const SKIP = new Set(['/auth/login', '/auth/register', '/auth/request-reset', '/auth/reset-password']);

function readCookie(req, name) {
  const raw = req.headers.cookie || '';
  const match = raw.split(';').find(c => c.trim().startsWith(name + '='));
  return match ? match.split('=')[1].trim() : null;
}

export function csrfToken(req, res, next) {
  if (!readCookie(req, COOKIE)) {
    const token = crypto.randomBytes(32).toString('hex');
    res.cookie(COOKIE, token, {
      httpOnly: false,
      secure: config.isProd || config.isStaging,
      sameSite: 'lax',
      path: '/'
    });
  }
  next();
}

export function csrfProtection(req, res, next) {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
    return next();
  }
  if (SKIP.has(req.path)) return next();
  if (req.path.startsWith('/uploads/')) return next();

  const cookie = readCookie(req, COOKIE);
  const header = req.get(HEADER);
  if (!cookie || !header || cookie !== header) {
    return res.status(403).json({ error: 'Token CSRF inválido' });
  }
  next();
}
