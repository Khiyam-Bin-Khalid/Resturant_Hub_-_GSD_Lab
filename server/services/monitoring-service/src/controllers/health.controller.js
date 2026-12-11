import { env } from '../config/env.js';

const startedAt = Date.now();

export async function health(req, res) {
  const deep = req.query.deep === '1';
  void deep;
  const checks = {};
  const ok = Object.values(checks).every((c) => c.ok !== false);
  res.status(ok ? 200 : 503).json({
    service: env.serviceName,
    status: ok ? 'ok' : 'degraded',
    uptimeSeconds: Math.round((Date.now() - startedAt) / 1000),
    checks,
    time: new Date().toISOString(),
  });
}
