import { Router } from 'express';
import { ROUTES } from '../config/routes.js';
import { requireAdmin } from '../middleware/auth.middleware.js';
import { proxyTo } from '../middleware/proxy.middleware.js';

/** Builds the gateway's routes from the routing table in config/routes.js. */
const router = Router();

for (const { prefix, service, admin } of ROUTES) {
  router.use(prefix, ...(admin ? [requireAdmin] : []), proxyTo(service, prefix));
}

export default router;
