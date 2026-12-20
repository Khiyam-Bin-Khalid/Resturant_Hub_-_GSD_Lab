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
    console.error(`[auth-service] Missing required environment variables: ${missing.join(', ')}`);
    process.exit(1);
  }
}

requireEnv(['MONGODB_URI', 'JWT_SECRET', 'INTERNAL_TOKEN', 'ADMIN_EMAIL', 'ADMIN_PASSWORD']);

export const env = {
  serviceName: 'auth-service',
  port: Number(process.env.PORT || 8001),
  isProd: process.env.NODE_ENV === 'production',
  trustProxy: Number(process.env.TRUST_PROXY_HOPS || 2),
  mongoUri: process.env.MONGODB_URI,
  dbName: `${process.env.MONGODB_DB_PREFIX || 'restaurant_hub'}_auth`,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '12h',
  sessionCookie: 'restauranthub_session',
  internalToken: process.env.INTERNAL_TOKEN,
  admin: {
    email: process.env.ADMIN_EMAIL.toLowerCase(),
    password: process.env.ADMIN_PASSWORD,
    name: process.env.ADMIN_NAME || 'Central administrator',
  },
  services: {
    restaurant: process.env.RESTAURANT_SERVICE_URL || 'http://localhost:8002',
    activity: process.env.ACTIVITY_SERVICE_URL || 'http://localhost:8004',
  },
};
