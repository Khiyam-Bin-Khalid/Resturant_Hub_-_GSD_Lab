import { Router } from 'express';
import { asyncHandler } from '../utils/asyncHandler.js';
import { health } from '../controllers/health.controller.js';

const router = Router();

// GET /health        liveness  (Docker HEALTHCHECK)
// GET /health?deep=1 readiness (pings this service's dependencies)
router.get('/', asyncHandler(health));

export default router;
