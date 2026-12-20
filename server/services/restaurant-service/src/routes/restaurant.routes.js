import { Router } from 'express';
import { asyncHandler } from '../utils/asyncHandler.js';
import { requireAdmin, requireAuth } from '../middleware/auth.middleware.js';
import { loadRestaurant } from '../middleware/loadRestaurant.middleware.js';
import { uploadImageFile, verifyImageFile } from '../middleware/upload.middleware.js';
import { validateNewRestaurant, validateProfile, validateSubscriptionStatus } from '../middleware/validate.middleware.js';
import {
  activity,
  create,
  deleteBackground,
  detail,
  list,
  nextId,
  remove,
  update,
  uploadBackground,
} from '../controllers/restaurant.controller.js';
import { updateSubscription } from '../controllers/subscription.controller.js';
import menuRoutes from './menu.routes.js';

const router = Router();
router.use(requireAuth);

router.get('/', requireAdmin, asyncHandler(list));
router.get('/next-id', requireAdmin, asyncHandler(nextId));
router.post('/', requireAdmin, validateNewRestaurant, asyncHandler(create));

// Managers and the super admin (loadRestaurant limits a manager to their own restaurant).
router.get('/:rid', loadRestaurant, asyncHandler(detail));
router.patch('/:rid', loadRestaurant, validateProfile, asyncHandler(update));
router.put('/:rid', loadRestaurant, validateProfile, asyncHandler(update));
router.put('/:rid/background', loadRestaurant, uploadImageFile, verifyImageFile, asyncHandler(uploadBackground));
router.delete('/:rid/background', loadRestaurant, asyncHandler(deleteBackground));

// Super admin only.
router.delete('/:rid', requireAdmin, loadRestaurant, asyncHandler(remove));
router.patch('/:rid/subscription', requireAdmin, loadRestaurant, validateSubscriptionStatus, asyncHandler(updateSubscription));
router.get('/:rid/activity', requireAdmin, loadRestaurant, asyncHandler(activity));
router.use('/:rid/menus', requireAdmin, loadRestaurant, menuRoutes);

export default router;
