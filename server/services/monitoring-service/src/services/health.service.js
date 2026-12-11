import { probe } from '../utils/probe.js';

/**
 * Every minute: probe each microservice's /health?deep=1. restaurant-service's deep check also
 * covers the cloud database and object storage. Availability = share of checks (last 24 h)
 * in which every service and dependency was healthy.
 */
const SERVICES = ['gateway', 'auth', 'restaurant', 'display', 'activity'];
const history = []; // { at, ok }
let last = null;

export async function runHealthChecks() {
  const results = await Promise.all(SERVICES.map((s) => probe(s, { deep: true })));
  const services = Object.fromEntries(
    SERVICES.map((s, i) => [s, { ok: results[i].ok, latencyMs: results[i].latencyMs, ...(results[i].error ? { error: results[i].error } : {}) }]),
  );
  services.monitoring = { ok: true, latencyMs: 0 };

  const restaurant = results[SERVICES.indexOf('restaurant')];
  const down = { ok: false, error: 'restaurant-service unreachable' };
  const database = restaurant.checks?.database || down;
  const storage = restaurant.checks?.storage || down;
  const allOk = Object.values(services).every((s) => s.ok) && database.ok && storage.ok;

  last = { at: new Date().toISOString(), api: services.gateway, database, storage, services };
  history.push({ at: Date.now(), ok: allOk });
  const dayAgo = Date.now() - 24 * 3600 * 1000;
  while (history.length && history[0].at < dayAgo) history.shift();
  return last;
}

export function startHealthChecks() {
  setTimeout(() => runHealthChecks().catch(() => {}), 5000).unref();
  setInterval(() => runHealthChecks().catch(() => {}), 60_000).unref();
}

export function getHealth() {
  const ok = history.filter((h) => h.ok).length;
  return {
    health: last,
    availability: history.length ? Math.round((ok / history.length) * 10000) / 100 : null,
    healthChecks: history.length,
  };
}
