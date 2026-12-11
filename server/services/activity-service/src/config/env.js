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
    console.error(`[activity-service] Missing required environment variables: ${missing.join(', ')}`);
    process.exit(1);
  }
}

requireEnv(['MONGODB_URI', 'JWT_SECRET', 'INTERNAL_TOKEN']);

export const env = {
  serviceName: 'activity-service',
  port: Number(process.env.PORT || 8004),
  isProd: process.env.NODE_ENV === 'production',
  trustProxy: Number(process.env.TRUST_PROXY_HOPS || 2),
  mongoUri: process.env.MONGODB_URI,
  dbName: `${process.env.MONGODB_DB_PREFIX || 'restaurant_hub'}_activity`,
  jwtSecret: process.env.JWT_SECRET,
  sessionCookie: 'restauranthub_session',
  internalToken: process.env.INTERNAL_TOKEN,
};
