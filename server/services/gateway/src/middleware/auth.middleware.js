import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

/**
 * Edge check: a valid session (cookie issued by auth-service, or a Bearer token) with one of the
 * allowed roles. Every service checks again, including which restaurant a manager owns.
 */
export const requireRole = (roles) => (req, res, next) => {
  const header = req.get('authorization');
  const token = req.cookies?.[env.sessionCookie] || (header?.startsWith('Bearer ') ? header.slice(7) : null);
  if (!token) return res.status(401).json({ error: 'Authentication required' });
  try {
    req.user = jwt.verify(token, env.jwtSecret);
  } catch {
    return res.status(401).json({ error: 'Session expired. Please sign in again.' });
  }
  // Sessions issued before roles existed must sign in again.
  if (!req.user.role) return res.status(401).json({ error: 'Session expired. Please sign in again.' });
  if (!roles.includes(req.user.role)) return res.status(403).json({ error: 'You don’t have access to this.' });
  next();
};
