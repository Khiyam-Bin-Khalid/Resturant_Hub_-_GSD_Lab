import { env } from '../config/env.js';
import { isDBConnected, pingDB } from '../config/db.js';

const startedAt = Date.now();

export async function health(req, res) {
  const deep = req.query.deep === '1';
  const checks = {
    database: deep && isDBConnected() ? { ok: true, latencyMs: await pingDB() } : { ok: isDBConnected() },
  };
  const ok = Object.values(checks).every((c) => c.ok !== false);
  res.status(ok ? 200 : 503).json({
    service: env.serviceName,
    status: ok ? 'ok' : 'degraded',
    uptimeSeconds: Math.round((Date.now() - startedAt) / 1000),
    checks,
    time: new Date().toISOString(),
  });
}
