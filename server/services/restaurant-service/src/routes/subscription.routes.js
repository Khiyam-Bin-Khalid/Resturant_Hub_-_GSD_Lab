import { Router } from 'express';
import { asyncHandler } from '../utils/asyncHandler.js';
import { requireAdmin, requireAuth, requireManager } from '../middleware/auth.middleware.js';
import { loadRestaurant, loadTargetRestaurant } from '../middleware/loadRestaurant.middleware.js';
import { validateActivation, validateDuration, validatePayment, validatePlan } from '../middleware/validate.middleware.js';
import {
  approve,
  deactivate,
  detail,
  editPlan,
  expired,
  list,
  payment,
  plans,
  reject,
  renew,
  request,
} from '../controllers/subscription.controller.js';

const router = Router();
router.use(requireAuth);

// Managers: read the plans and their own subscription, and ask for a plan. Nothing else.
router.get('/plans', asyncHandler(plans));
router.post('/request', requireManager, loadTargetRestaurant, validateDuration, asyncHandler(request));

// Super admin: everything that changes a subscription.
router.get('/', requireAdmin, asyncHandler(list));
router.get('/expired', requireAdmin, asyncHandler(expired));
router.put('/plans/:durationMonths', requireAdmin, validatePlan, asyncHandler(editPlan));
router.post('/approve/:id', requireAdmin, validatePayment, asyncHandler(approve));
router.post('/reject/:id', requireAdmin, asyncHandler(reject));
router.put('/:id/renew', requireAdmin, validateActivation, asyncHandler(renew));
router.put('/:id/deactivate', requireAdmin, asyncHandler(deactivate));
router.put('/:id/payment', requireAdmin, validatePayment, asyncHandler(payment));

router.get('/:rid', loadRestaurant, asyncHandler(detail));

export default router;
