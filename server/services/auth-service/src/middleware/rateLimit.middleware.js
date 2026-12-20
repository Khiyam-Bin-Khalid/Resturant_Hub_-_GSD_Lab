import rateLimit from 'express-rate-limit';

/** Brute-force protection: 10 failed sign-in attempts per 15 minutes per client IP. */
export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true, // several managers can share one restaurant's IP
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many sign-in attempts. Try again in 15 minutes.' },
});
