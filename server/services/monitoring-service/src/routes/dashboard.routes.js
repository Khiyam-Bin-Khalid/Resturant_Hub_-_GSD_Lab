import { Router } from 'express';
import { asyncHandler } from '../utils/asyncHandler.js';
import { requireAdmin } from '../middleware/auth.middleware.js';
import { getOverview } from '../controllers/overview.controller.js';
import { getMonitoring, runCheck } from '../controllers/monitoring.controller.js';
import { getCloud } from '../controllers/cloud.controller.js';

const router = Router();
router.use(requireAdmin);

router.get('/overview', asyncHandler(getOverview));
router.get('/monitoring', asyncHandler(getMonitoring));
router.post('/monitoring/check', asyncHandler(runCheck));
router.get('/cloud', asyncHandler(getCloud));

export default router;
