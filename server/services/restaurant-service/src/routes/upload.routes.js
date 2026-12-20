import { Router } from 'express';
import { asyncHandler } from '../utils/asyncHandler.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { loadTargetRestaurant } from '../middleware/loadRestaurant.middleware.js';
import { uploadImageFile, verifyImageFile } from '../middleware/upload.middleware.js';
import { uploadBackground } from '../controllers/restaurant.controller.js';

const router = Router();

// Ownership is checked before the file is read.
router.post('/background', requireAuth, loadTargetRestaurant, uploadImageFile, verifyImageFile, asyncHandler(uploadBackground));

export default router;
