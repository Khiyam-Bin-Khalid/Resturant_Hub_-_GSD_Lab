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
    console.error(`[restaurant-service] Missing required environment variables: ${missing.join(', ')}`);
    process.exit(1);
  }
}

requireEnv(['MONGODB_URI', 'JWT_SECRET', 'INTERNAL_TOKEN', 'S3_BUCKET']);

export const env = {
  serviceName: 'restaurant-service',
  port: Number(process.env.PORT || 8002),
  isProd: process.env.NODE_ENV === 'production',
  trustProxy: Number(process.env.TRUST_PROXY_HOPS || 2),
  mongoUri: process.env.MONGODB_URI,
  dbName: `${process.env.MONGODB_DB_PREFIX || 'restaurant_hub'}_restaurants`,
  jwtSecret: process.env.JWT_SECRET,
  sessionCookie: 'restauranthub_session',
  internalToken: process.env.INTERNAL_TOKEN,
  expiryCron: process.env.SUBSCRIPTION_CHECK_CRON || '* * * * *', // every minute
  pollSeconds: Number(process.env.DISPLAY_POLL_SECONDS || 10),
  s3: {
    bucket: process.env.S3_BUCKET,
    region: process.env.AWS_REGION || 'us-east-1',
    prefix: process.env.S3_PREFIX || 'restaurant-hub',
    publicBaseUrl: process.env.S3_PUBLIC_BASE_URL || '',
  },
  upload: {
    maxBytes: 10 * 1024 * 1024,
    mimeTypes: ['image/png', 'image/jpeg', 'image/webp'],
  },
  services: {
    auth: process.env.AUTH_SERVICE_URL || 'http://localhost:8001',
    display: process.env.DISPLAY_SERVICE_URL || 'http://localhost:8003',
    activity: process.env.ACTIVITY_SERVICE_URL || 'http://localhost:8004',
  },
};
