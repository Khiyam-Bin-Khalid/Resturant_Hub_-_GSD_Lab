import { env } from '../config/env.js';
import { probe } from '../utils/probe.js';

const startedAt = Date.now();

/** GET /health   the gateway's own liveness (Docker HEALTHCHECK) */
export function health(req, res) {
  res.json({
    service: env.serviceName,
    status: 'ok',
    uptimeSeconds: Math.round((Date.now() - startedAt) / 1000),
    checks: {},
    time: new Date().toISOString(),
  });
}

/** GET /api/health   aggregated health of every service (public: uptime monitors, admin header) */
export async function systemHealth(req, res) {
  const names = Object.keys(env.services);
  const results = await Promise.all(names.map((n) => probe(n)));
  const services = Object.fromEntries(names.map((n, i) => [n, { status: results[i].status, latencyMs: results[i].latencyMs }]));
  const ok = results.every((r) => r.ok);
  res.status(ok ? 200 : 503).json({
    status: ok ? 'ok' : 'degraded',
    gateway: 'ok',
    services,
    time: new Date().toISOString(),
  });
}
