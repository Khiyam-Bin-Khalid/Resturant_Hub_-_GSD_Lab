import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

/**
 * Verifies a super admin session (cookie issued by auth-service, or a Bearer token).
 * Every service checks it itself: it never assumes the caller is the gateway.
 */
export function requireAdmin(req, res, next) {
  const header = req.get('authorization');
  const token = req.cookies?.[env.sessionCookie] || (header?.startsWith('Bearer ') ? header.slice(7) : null);
  if (!token) return res.status(401).json({ error: 'Authentication required' });
  try {
    req.user = jwt.verify(token, env.jwtSecret);
  } catch {
    return res.status(401).json({ error: 'Session expired. Please sign in again.' });
  }
  if (!req.user.role) return res.status(401).json({ error: 'Session expired. Please sign in again.' });
  if (req.user.role !== 'super_admin') return res.status(403).json({ error: 'Administrator access required' });
  next();
}
