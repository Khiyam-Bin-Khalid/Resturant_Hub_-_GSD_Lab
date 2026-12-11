import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

/**
 * Verifies the administrator session (cookie issued by auth-service, or a Bearer token).
 * Every service checks it itself: it never assumes the caller is the gateway.
 */
export function requireAdmin(req, res, next) {
  const header = req.get('authorization');
  const token = req.cookies?.[env.sessionCookie] || (header?.startsWith('Bearer ') ? header.slice(7) : null);
  if (!token) return res.status(401).json({ error: 'Authentication required' });
  try {
    req.admin = jwt.verify(token, env.jwtSecret);
    next();
  } catch {
    res.status(401).json({ error: 'Session expired. Please sign in again.' });
  }
}
