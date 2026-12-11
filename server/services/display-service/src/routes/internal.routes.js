import { Router } from 'express';
import { requireInternal } from '../middleware/internal.middleware.js';
import { connections, connectionsFor, notify } from '../controllers/internal.controller.js';

/** Service-to-service API (never routed by the gateway). */
const router = Router();
router.use(requireInternal);

router.post('/displays/:rid/notify', notify);
router.get('/connections', connections);
router.get('/connections/:rid', connectionsFor);

export default router;
