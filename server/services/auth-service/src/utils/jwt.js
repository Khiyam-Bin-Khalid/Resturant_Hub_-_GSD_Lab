import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

export function signToken(user) {
  return jwt.sign(
    {
      sub: String(user._id),
      email: user.email,
      name: user.name,
      role: user.role,
      restaurantId: user.restaurantId,
      tv: user.tokenVersion,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn },
  );
}

/** `secure` follows the real protocol (Nginx sets X-Forwarded-Proto), so HTTPS deployments get secure cookies. */
export function cookieOptions(req, remember = false) {
  return {
    httpOnly: true,
    secure: Boolean(req?.secure),
    sameSite: 'lax',
    path: '/',
    ...(remember ? { maxAge: 7 * 24 * 60 * 60 * 1000 } : {}),
  };
}
