/**
 * monitoring-service: host metrics, health checks of every service, dashboard aggregation. No database.
 */
import { env } from './config/env.js';
import app from './app.js';
import { startSampling } from './services/metrics.service.js';
import { startHealthChecks } from './services/health.service.js';

async function start() {
  startSampling();
  startHealthChecks();
  const server = app.listen(env.port, () => console.log(`[${env.serviceName}] listening on :${env.port}`));

  const shutdown = (signal) => {
    console.log(`[${env.serviceName}] ${signal} received, shutting down`);
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

start().catch((err) => {
  console.error(`[${env.serviceName}] Failed to start:`, err);
  process.exit(1);
});
