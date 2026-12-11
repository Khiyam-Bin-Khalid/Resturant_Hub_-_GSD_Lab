import { Router } from 'express';
import { asyncHandler } from '../utils/asyncHandler.js';
import { uploadMenuImage, verifyImageFile } from '../middleware/upload.middleware.js';
import { discard, publish, upload } from '../controllers/menu.controller.js';

/** Mounted at /api/restaurants/:rid/menus (req.restaurant is already loaded). */
const router = Router({ mergeParams: true });

router.post('/', uploadMenuImage, verifyImageFile, asyncHandler(upload));
router.post('/:menuId/publish', asyncHandler(publish));
router.delete('/:menuId', asyncHandler(discard));

export default router;
