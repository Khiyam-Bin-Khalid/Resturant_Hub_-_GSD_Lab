import { Router } from 'express';
import { asyncHandler } from '../utils/asyncHandler.js';
import { requireAdmin } from '../middleware/auth.middleware.js';
import { listActivity } from '../controllers/activity.controller.js';

const router = Router();

router.get('/', requireAdmin, asyncHandler(listActivity));

export default router;
