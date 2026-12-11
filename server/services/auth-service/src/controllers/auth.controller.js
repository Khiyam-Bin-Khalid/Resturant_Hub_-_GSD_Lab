import { env } from '../config/env.js';
import { authenticate } from '../services/admin.service.js';
import { logActivity } from '../services/activity.client.js';
import { cookieOptions, signToken } from '../utils/jwt.js';

const publicAdmin = (a) => ({ email: a.email, name: a.name });

/** POST /api/auth/login */
export async function login(req, res) {
  const { email, password, remember } = req.credentials;
  const admin = await authenticate(email, password);
  if (!admin) return res.status(401).json({ error: 'Email or password is incorrect.' });

  logActivity(null, 'Administrator signed in', admin.email, 'Success');
  res.cookie(env.sessionCookie, signToken(admin), cookieOptions(req, remember));
  res.json({ admin: publicAdmin(admin) });
}

/** POST /api/auth/logout */
export function logout(req, res) {
  res.clearCookie(env.sessionCookie, cookieOptions(req));
  res.json({ ok: true });
}

/** GET /api/auth/me */
export function me(req, res) {
  res.json({ admin: publicAdmin(req.admin) });
}
