import { env } from '../config/env.js';

/** Calls a service's /health (never throws). */
export async function probe(service, { timeout = 2500 } = {}) {
  const start = Date.now();
  try {
    const res = await fetch(`${env.services[service]}/health`, { signal: AbortSignal.timeout(timeout) });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok && data.status === 'ok', status: data.status || 'down', latencyMs: Date.now() - start };
  } catch {
    return { ok: false, status: 'down', latencyMs: Date.now() - start };
  }
}
