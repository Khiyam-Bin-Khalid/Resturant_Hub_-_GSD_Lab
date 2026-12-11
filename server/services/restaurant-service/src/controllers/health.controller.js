import { env } from '../config/env.js';
import { isDBConnected, pingDB } from '../config/db.js';
import { pingStorage } from '../services/storage.service.js';

const startedAt = Date.now();

export async function health(req, res) {
  const deep = req.query.deep === '1';
  const probe = async (fn) => {
    try {
      return { ok: true, latencyMs: await fn() };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  };
  // Readiness also covers the cloud database and object storage this service depends on.
  const checks = deep
    ? {
        database: isDBConnected() ? await probe(pingDB) : { ok: false, error: 'disconnected' },
        storage: await probe(pingStorage),
      }
    : { database: { ok: isDBConnected() } };
  const ok = Object.values(checks).every((c) => c.ok !== false);
  res.status(ok ? 200 : 503).json({
    service: env.serviceName,
    status: ok ? 'ok' : 'degraded',
    uptimeSeconds: Math.round((Date.now() - startedAt) / 1000),
    checks,
    time: new Date().toISOString(),
  });
}
