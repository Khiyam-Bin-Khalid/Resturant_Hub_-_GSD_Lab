import { Router } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { Admin, logActivity } from '../models/index.js';
import { COOKIE_NAME, cookieOptions, requireAdmin, signToken } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errors.js';

const router = Router();

// Brute-force protection: 10 attempts per 15 minutes per IP.
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many sign-in attempts. Try again in 15 minutes.' },
});

router.post(
  '/login',
  loginLimiter,
  asyncHandler(async (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    if (!email || !password) return res.status(400).json({ error: 'Email and password are required.' });

    const admin = await Admin.findOne({ email });
    const ok = admin && (await bcrypt.compare(password, admin.passwordHash));
    if (!ok) return res.status(401).json({ error: 'Email or password is incorrect.' });

    admin.lastLoginAt = new Date();
    await admin.save();
    await logActivity(null, 'Administrator signed in', admin.email, 'Success');

    const token = signToken(admin);
    res.cookie(COOKIE_NAME, token, cookieOptions(Boolean(req.body?.remember), req));
    res.json({ admin: { email: admin.email, name: admin.name } });
  }),
);

router.post('/logout', (req, res) => {
  res.clearCookie(COOKIE_NAME, { ...cookieOptions(false, req), maxAge: undefined });
  res.json({ ok: true });
});

router.get('/me', requireAdmin, (req, res) => {
  res.json({ admin: { email: req.admin.email, name: req.admin.name } });
});

export default router;
