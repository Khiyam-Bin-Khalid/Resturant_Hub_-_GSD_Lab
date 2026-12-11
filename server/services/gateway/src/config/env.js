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
    console.error(`[gateway] Missing required environment variables: ${missing.join(', ')}`);
    process.exit(1);
  }
}

requireEnv(['JWT_SECRET']);

export const env = {
  serviceName: 'api-gateway',
  port: Number(process.env.PORT || 8000),
  isProd: process.env.NODE_ENV === 'production',
  trustProxy: Number(process.env.TRUST_PROXY_HOPS || 1), // only Nginx is in front of the gateway
  jwtSecret: process.env.JWT_SECRET,
  sessionCookie: 'restauranthub_session',
  clientOrigins: (process.env.CLIENT_ORIGIN || '').split(',').map((s) => s.trim()).filter(Boolean),
  services: {
    auth: process.env.AUTH_SERVICE_URL || 'http://localhost:8001',
    restaurant: process.env.RESTAURANT_SERVICE_URL || 'http://localhost:8002',
    display: process.env.DISPLAY_SERVICE_URL || 'http://localhost:8003',
    activity: process.env.ACTIVITY_SERVICE_URL || 'http://localhost:8004',
    monitoring: process.env.MONITORING_SERVICE_URL || 'http://localhost:8005',
  },
};
