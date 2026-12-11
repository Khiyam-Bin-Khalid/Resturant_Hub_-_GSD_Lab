import { Router } from 'express';
import { asyncHandler } from '../utils/asyncHandler.js';
import { displayLimiter } from '../middleware/rateLimit.middleware.js';
import { sseHeaders } from '../middleware/sse.middleware.js';
import { getDisplay, streamDisplay } from '../controllers/display.controller.js';

/** Public endpoints used by customer screens at /display/RESTxxx. */
const router = Router();
router.use(displayLimiter);

router.get('/:rid', asyncHandler(getDisplay));
router.get('/:rid/stream', sseHeaders, streamDisplay);

export default router;
