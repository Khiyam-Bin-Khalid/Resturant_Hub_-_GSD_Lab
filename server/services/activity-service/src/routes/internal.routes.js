import { Router } from 'express';
import { asyncHandler } from '../utils/asyncHandler.js';
import { requireInternal } from '../middleware/internal.middleware.js';
import { validateActivity } from '../middleware/validate.middleware.js';
import { createActivity, listActivity } from '../controllers/activity.controller.js';

/** Service-to-service API (never routed by the gateway). */
const router = Router();
router.use(requireInternal);

router.post('/activity', validateActivity, asyncHandler(createActivity));
router.get('/activity', asyncHandler(listActivity));

export default router;
