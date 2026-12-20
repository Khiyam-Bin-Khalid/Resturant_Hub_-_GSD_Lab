import { Router } from 'express';
import { asyncHandler } from '../utils/asyncHandler.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { loadRestaurant, loadTargetRestaurant } from '../middleware/loadRestaurant.middleware.js';
import { validateCategory, validateItemUpdate, validateNewItem } from '../middleware/validate.middleware.js';
import { uploadImageFile, verifyImageFile } from '../middleware/upload.middleware.js';
import {
  createCategory,
  createItem,
  deleteItemImage,
  editCategory,
  editItem,
  removeCategory,
  removeItem,
  show,
  uploadItemImage,
} from '../controllers/board.controller.js';

/** The dynamic menu: managers for their own restaurant, the super admin for any (?restaurantId=). */
const router = Router();
router.use(requireAuth);

router.get('/:rid', loadRestaurant, asyncHandler(show));

router.post('/categories', loadTargetRestaurant, validateCategory, asyncHandler(createCategory));
router.put('/categories/:id', loadTargetRestaurant, validateCategory, asyncHandler(editCategory));
router.delete('/categories/:id', loadTargetRestaurant, asyncHandler(removeCategory));

router.post('/items', loadTargetRestaurant, validateNewItem, asyncHandler(createItem));
router.put('/items/:id', loadTargetRestaurant, validateItemUpdate, asyncHandler(editItem));
router.delete('/items/:id', loadTargetRestaurant, asyncHandler(removeItem));
// Ownership is checked before the file is read.
router.put('/items/:id/image', loadTargetRestaurant, uploadImageFile, verifyImageFile, asyncHandler(uploadItemImage));
router.delete('/items/:id/image', loadTargetRestaurant, asyncHandler(deleteItemImage));

export default router;
