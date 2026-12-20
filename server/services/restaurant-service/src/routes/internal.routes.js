import { Router } from 'express';
import { asyncHandler } from '../utils/asyncHandler.js';
import { requireInternal } from '../middleware/internal.middleware.js';
import { displayState, heartbeat, restaurantExists, stats, storageStats } from '../controllers/internal.controller.js';

/** Service-to-service API (never routed by the gateway). */
const router = Router();
router.use(requireInternal);

router.get('/display-state/:rid', asyncHandler(displayState));
router.get('/restaurants/:rid', asyncHandler(restaurantExists));
router.post('/restaurants/:rid/heartbeat', asyncHandler(heartbeat));
router.get('/stats', asyncHandler(stats));
router.get('/storage-stats', asyncHandler(storageStats));

export default router;
