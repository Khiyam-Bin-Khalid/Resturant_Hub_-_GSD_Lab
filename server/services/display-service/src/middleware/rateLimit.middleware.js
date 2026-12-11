import rateLimit from 'express-rate-limit';

/** Public screens: 120 requests per minute per IP is far above normal polling. */
export const displayLimiter = rateLimit({
  windowMs: 60_000,
  limit: 120,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
});
