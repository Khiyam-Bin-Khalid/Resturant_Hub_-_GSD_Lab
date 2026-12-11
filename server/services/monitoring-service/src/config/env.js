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
    console.error(`[monitoring-service] Missing required environment variables: ${missing.join(', ')}`);
    process.exit(1);
  }
}

requireEnv(['JWT_SECRET', 'INTERNAL_TOKEN']);

export const env = {
  serviceName: 'monitoring-service',
  port: Number(process.env.PORT || 8005),
  isProd: process.env.NODE_ENV === 'production',
  trustProxy: Number(process.env.TRUST_PROXY_HOPS || 2),
  jwtSecret: process.env.JWT_SECRET,
  sessionCookie: 'restauranthub_session',
  internalToken: process.env.INTERNAL_TOKEN,
  dbPrefix: process.env.MONGODB_DB_PREFIX || 'restaurant_hub',
  pollSeconds: Number(process.env.DISPLAY_POLL_SECONDS || 10),
  metricsScope: process.env.METRICS_SCOPE || 'auto',
  cloud: {
    provider: process.env.CLOUD_PROVIDER || 'Cloud VM',
    vmName: process.env.VM_NAME || 'Virtual machine',
    vmDetails: process.env.VM_DETAILS || '',
  },
  services: {
    gateway: process.env.GATEWAY_URL || 'http://localhost:8000',
    auth: process.env.AUTH_SERVICE_URL || 'http://localhost:8001',
    restaurant: process.env.RESTAURANT_SERVICE_URL || 'http://localhost:8002',
    display: process.env.DISPLAY_SERVICE_URL || 'http://localhost:8003',
    activity: process.env.ACTIVITY_SERVICE_URL || 'http://localhost:8004',
  },
};
