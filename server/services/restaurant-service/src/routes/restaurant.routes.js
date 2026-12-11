import { Router } from 'express';
import { asyncHandler } from '../utils/asyncHandler.js';
import { requireAdmin } from '../middleware/auth.middleware.js';
import { loadRestaurant } from '../middleware/loadRestaurant.middleware.js';
import { validateRestaurantName, validateSubscriptionStatus } from '../middleware/validate.middleware.js';
import { activity, create, detail, list, nextId, remove, rename } from '../controllers/restaurant.controller.js';
import { updateSubscription } from '../controllers/subscription.controller.js';
import menuRoutes from './menu.routes.js';

const router = Router();
router.use(requireAdmin);

router.get('/', asyncHandler(list));
router.get('/next-id', asyncHandler(nextId));
router.post('/', validateRestaurantName, asyncHandler(create));

router.get('/:rid', loadRestaurant, asyncHandler(detail));
router.patch('/:rid', loadRestaurant, validateRestaurantName, asyncHandler(rename));
router.delete('/:rid', loadRestaurant, asyncHandler(remove));

router.patch('/:rid/subscription', loadRestaurant, validateSubscriptionStatus, asyncHandler(updateSubscription));
router.get('/:rid/activity', loadRestaurant, asyncHandler(activity));

router.use('/:rid/menus', loadRestaurant, menuRoutes);

export default router;
