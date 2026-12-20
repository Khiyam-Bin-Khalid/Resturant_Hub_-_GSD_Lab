/**
 * restaurant-service: restaurants, menus, backgrounds, subscriptions and notifications.
 * Owns database <prefix>_restaurants and the Amazon S3 images. Runs the subscription expiry job.
 */
import { env } from './config/env.js';
import app from './app.js';
import { connectDB, disconnectDB } from './config/db.js';
import { ensurePlans } from './services/subscription.service.js';
import { startExpiryJob } from './services/expiry.service.js';

async function start() {
  await connectDB();
  await ensurePlans();
  const server = app.listen(env.port, () => console.log(`[${env.serviceName}] listening on :${env.port}`));
  const expiryJob = startExpiryJob();

  const shutdown = (signal) => {
    console.log(`[${env.serviceName}] ${signal} received, shutting down`);
    expiryJob.stop();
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
