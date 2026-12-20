import { Router } from 'express';
import { asyncHandler } from '../utils/asyncHandler.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { loginLimiter } from '../middleware/rateLimit.middleware.js';
import { validateLogin } from '../middleware/validate.middleware.js';
import { login, logout, me } from '../controllers/auth.controller.js';

const router = Router();

router.post('/login', loginLimiter, validateLogin, asyncHandler(login));
router.post('/logout', logout);
router.get('/me', requireAuth, me);

export default router;
