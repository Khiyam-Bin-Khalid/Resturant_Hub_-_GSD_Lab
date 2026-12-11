import { Router } from 'express';
import { asyncHandler } from '../utils/asyncHandler.js';
import { health, systemHealth } from '../controllers/health.controller.js';

export const healthRoutes = Router().get('/', health);
export const systemHealthRoutes = Router().get('/', asyncHandler(systemHealth));

export default healthRoutes;
