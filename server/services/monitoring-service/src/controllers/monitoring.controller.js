import { env } from '../config/env.js';
import { MICROSERVICES } from '../config/catalog.js';
import { callService } from '../utils/serviceClient.js';
import { getHostMetrics } from '../services/metrics.service.js';
import { getHealth, runHealthChecks } from '../services/health.service.js';
import { soft } from './overview.controller.js';

/** GET /api/monitoring */
export async function getMonitoring(req, res) {
  const streams = await soft(callService('display', '/internal/connections', { timeout: 2000 }), { total: 0 });
  res.json({
    ...getHostMetrics(),
    ...getHealth(),
    liveStreams: streams.total,
    pollSeconds: env.pollSeconds,
    microservices: MICROSERVICES,
  });
}

/** POST /api/monitoring/check */
export async function runCheck(req, res) {
  res.json({ health: await runHealthChecks() });
}
