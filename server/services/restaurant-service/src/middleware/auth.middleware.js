import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { callService } from '../utils/serviceClient.js';

const SIGN_IN_AGAIN = { error: 'Session expired. Please sign in again.' };

export const isManager = (req) => req.user.role === 'restaurant_manager';

/**
 * Verifies the session (cookie issued by auth-service, or a Bearer token); it never assumes the
 * caller is the gateway. For managers auth-service is asked on every request, so a deactivated
 * account or a password reset takes effect at once and the restaurant comes from the database.
 */
export async function requireAuth(req, res, next) {
  const header = req.get('authorization');
  const token = req.cookies?.[env.sessionCookie] || (header?.startsWith('Bearer ') ? header.slice(7) : null);
  if (!token) return res.status(401).json({ error: 'Authentication required' });
  let session;
  try {
    session = jwt.verify(token, env.jwtSecret);
  } catch {
    return res.status(401).json(SIGN_IN_AGAIN);
  }
  if (session.role === 'super_admin') {
    req.user = { id: session.sub, email: session.email, role: session.role, restaurantId: null };
    return next();
  }
  if (session.role !== 'restaurant_manager') return res.status(401).json(SIGN_IN_AGAIN);
  try {
    const { user } = await callService('auth', `/internal/users/${encodeURIComponent(session.sub)}`);
    if (!user.active || user.tokenVersion !== session.tv || user.role !== session.role) return res.status(401).json(SIGN_IN_AGAIN);
    req.user = { id: session.sub, email: session.email, role: user.role, restaurantId: user.restaurantId };
    next();
  } catch (err) {
    if (err.status === 404) return res.status(401).json(SIGN_IN_AGAIN);
    next(err);
  }
}

/** Use after requireAuth. */
export function requireAdmin(req, res, next) {
  if (req.user.role !== 'super_admin') return res.status(403).json({ error: 'Administrator access required' });
  next();
}

/** Use after requireAuth. */
export function requireManager(req, res, next) {
  if (!isManager(req)) return res.status(403).json({ error: 'Restaurant manager access required' });
  next();
}
