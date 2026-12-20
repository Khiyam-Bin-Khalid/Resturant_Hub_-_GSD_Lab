import { Router } from 'express';
import { asyncHandler } from '../utils/asyncHandler.js';
import { requireAdmin, requireAuth } from '../middleware/auth.middleware.js';
import { validateManagerUpdate, validateNewManager } from '../middleware/validate.middleware.js';
import { create, list, remove, update } from '../controllers/user.controller.js';

/** Restaurant manager accounts: super admin only. */
const router = Router();
router.use(requireAuth, requireAdmin);

router.get('/', asyncHandler(list));
router.post('/', validateNewManager, asyncHandler(create));
router.patch('/:id', validateManagerUpdate, asyncHandler(update));
router.delete('/:id', asyncHandler(remove));

export default router;
