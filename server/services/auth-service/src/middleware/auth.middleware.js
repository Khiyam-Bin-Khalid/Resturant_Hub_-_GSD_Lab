import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { ROLES } from '../models/user.model.js';
import { findUser } from '../services/user.service.js';

/** Verifies the session (cookie or Bearer token) and that the account still exists, is active and wasn't reset. */
export async function requireAuth(req, res, next) {
  const header = req.get('authorization');
  const token = req.cookies?.[env.sessionCookie] || (header?.startsWith('Bearer ') ? header.slice(7) : null);
  if (!token) return res.status(401).json({ error: 'Authentication required' });
  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret);
  } catch {
    return res.status(401).json({ error: 'Session expired. Please sign in again.' });
  }
  try {
    const user = payload.role ? await findUser(payload.sub) : null;
    if (!user || !user.active || user.tokenVersion !== payload.tv) {
      return res.status(401).json({ error: 'Session expired. Please sign in again.' });
    }
    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

/** Use after requireAuth. */
export function requireAdmin(req, res, next) {
  if (req.user.role !== ROLES.ADMIN) return res.status(403).json({ error: 'Administrator access required' });
  next();
}
