import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

export const COOKIE_NAME = 'restauranthub_session';

export function signToken(admin) {
  return jwt.sign({ sub: String(admin._id), email: admin.email, name: admin.name }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });
}

/** `secure` follows the real protocol (Nginx sets X-Forwarded-Proto), so HTTPS deployments get secure cookies. */
export function cookieOptions(remember, req) {
  return {
    httpOnly: true,
    secure: Boolean(req?.secure),
    sameSite: 'lax',
    path: '/',
    ...(remember ? { maxAge: 7 * 24 * 60 * 60 * 1000 } : {}),
  };
}

/** Accepts the session cookie or an `Authorization: Bearer <token>` header. */
export function requireAdmin(req, res, next) {
  const header = req.get('authorization');
  const token = req.cookies?.[COOKIE_NAME] || (header?.startsWith('Bearer ') ? header.slice(7) : null);
  if (!token) return res.status(401).json({ error: 'Authentication required' });
  try {
    req.admin = jwt.verify(token, env.jwtSecret);
    next();
  } catch {
    res.status(401).json({ error: 'Session expired. Please sign in again.' });
  }
}
