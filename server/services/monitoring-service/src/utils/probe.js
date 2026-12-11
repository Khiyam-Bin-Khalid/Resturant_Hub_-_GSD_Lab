import { env } from '../config/env.js';

/** Calls another service's /health (never throws). */
export async function probe(service, { deep = false, timeout = 4000 } = {}) {
  const start = Date.now();
  try {
    const res = await fetch(`${env.services[service]}/health${deep ? '?deep=1' : ''}`, { signal: AbortSignal.timeout(timeout) });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok && data.status === 'ok', latencyMs: Date.now() - start, ...data };
  } catch (err) {
    return { ok: false, status: 'down', latencyMs: Date.now() - start, error: err.name === 'TimeoutError' ? 'timeout' : 'unreachable' };
  }
}
