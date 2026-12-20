import { Router } from 'express';
import { asyncHandler } from '../utils/asyncHandler.js';
import { uploadImageFile, verifyImageFile } from '../middleware/upload.middleware.js';
import { discard, publish, upload } from '../controllers/menu.controller.js';

/** Menu image versions. Mounted at /api/restaurants/:rid/menus (req.restaurant is already loaded; super admin only). */
const router = Router({ mergeParams: true });

router.post('/', uploadImageFile, verifyImageFile, asyncHandler(upload));
router.post('/:menuId/publish', asyncHandler(publish));
router.delete('/:menuId', asyncHandler(discard));

export default router;
