import { env } from '../config/env.js';
import { ROLES } from '../models/user.model.js';
import { authenticate } from '../services/user.service.js';
import { logActivity } from '../services/activity.client.js';
import { cookieOptions, signToken } from '../utils/jwt.js';
import { serializeSessionUser } from '../utils/serializers.js';

/** POST /api/auth/login   (super admin and restaurant managers) */
export async function login(req, res) {
  const { email, password, remember } = req.credentials;
  const user = await authenticate(email, password);
  if (!user) return res.status(401).json({ error: 'Email or password is incorrect.' });

  const who = user.role === ROLES.ADMIN ? 'Administrator' : 'Restaurant manager';
  logActivity(user.restaurantId, `${who} signed in`, user.email, 'Success');
  res.cookie(env.sessionCookie, signToken(user), cookieOptions(req, remember));
  res.json({ user: serializeSessionUser(user) });
}

/** POST /api/auth/logout */
export function logout(req, res) {
  res.clearCookie(env.sessionCookie, cookieOptions(req));
  res.json({ ok: true });
}

/** GET /api/auth/me */
export function me(req, res) {
  res.json({ user: serializeSessionUser(req.user) });
}
