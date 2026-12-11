import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

// This service's own .env first; in local development fall back to the shared server/.env.
// In Docker the variables come from the container environment.
const here = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: [path.resolve(here, '../../.env'), path.resolve(here, '../../../../.env')], quiet: true });

function requireEnv(keys) {
  const missing = keys.filter((k) => !process.env[k]);
  if (missing.length) {
    console.error(`[display-service] Missing required environment variables: ${missing.join(', ')}`);
    process.exit(1);
  }
}

requireEnv(['INTERNAL_TOKEN']);

export const env = {
  serviceName: 'display-service',
  port: Number(process.env.PORT || 8003),
  isProd: process.env.NODE_ENV === 'production',
  trustProxy: Number(process.env.TRUST_PROXY_HOPS || 2),
  internalToken: process.env.INTERNAL_TOKEN,
  heartbeatThrottleMs: 10_000,
  keepAliveMs: 25_000,
  services: {
    restaurant: process.env.RESTAURANT_SERVICE_URL || 'http://localhost:8002',
    activity: process.env.ACTIVITY_SERVICE_URL || 'http://localhost:8004',
  },
};
