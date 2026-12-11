/**
 * auth-service: administrator accounts and sessions. Owns database <prefix>_auth (admins).
 */
import { env } from './config/env.js';
import app from './app.js';
import { connectDB, disconnectDB } from './config/db.js';
import { ensureAdmin } from './services/admin.service.js';

async function start() {
  await connectDB();
  await ensureAdmin();
  const server = app.listen(env.port, () => console.log(`[${env.serviceName}] listening on :${env.port}`));

  const shutdown = (signal) => {
    console.log(`[${env.serviceName}] ${signal} received, shutting down`);
    server.close(() => Promise.resolve(disconnectDB()).finally(() => process.exit(0)));
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

start().catch((err) => {
  console.error(`[${env.serviceName}] Failed to start:`, err);
  process.exit(1);
});
