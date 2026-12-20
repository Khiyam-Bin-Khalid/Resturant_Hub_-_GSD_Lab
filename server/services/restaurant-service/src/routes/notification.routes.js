import { Router } from 'express';
import { asyncHandler } from '../utils/asyncHandler.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { list, read, readAll } from '../controllers/notification.controller.js';

const router = Router();
router.use(requireAuth);

router.get('/', asyncHandler(list));
router.put('/read-all', asyncHandler(readAll));
router.put('/:id/read', asyncHandler(read));

export default router;
