import crypto from 'node:crypto';
import { env } from '../config/env.js';

/** Guards /internal/* routes: only other services holding INTERNAL_TOKEN may call them. */
export function requireInternal(req, res, next) {
  const given = Buffer.from(String(req.get('x-internal-token') || ''));
  const expected = Buffer.from(env.internalToken);
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) {
    return res.status(403).json({ error: 'Internal endpoint' });
  }
  next();
}
