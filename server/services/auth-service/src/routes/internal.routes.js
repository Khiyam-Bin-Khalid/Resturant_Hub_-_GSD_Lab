import { Router } from 'express';
import { asyncHandler } from '../utils/asyncHandler.js';
import { requireInternal } from '../middleware/internal.middleware.js';
import { internalUser, removeForRestaurant } from '../controllers/user.controller.js';

/** Service-to-service API (never routed by the gateway). */
const router = Router();
router.use(requireInternal);

router.get('/users/:id', asyncHandler(internalUser));
router.delete('/restaurants/:rid/managers', asyncHandler(removeForRestaurant));

export default router;
