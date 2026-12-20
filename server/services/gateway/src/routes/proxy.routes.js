import { Router } from 'express';
import { ROUTES } from '../config/routes.js';
import { requireRole } from '../middleware/auth.middleware.js';
import { proxyTo } from '../middleware/proxy.middleware.js';

/** Builds the gateway's routes from the routing table in config/routes.js. */
const router = Router();

for (const { prefix, service, roles } of ROUTES) {
  router.use(prefix, ...(roles ? [requireRole(roles)] : []), proxyTo(service, prefix));
}

export default router;
