import cors from 'cors';
import { env } from '../config/env.js';

/** Same-origin behind Nginx needs no CORS; enabled only when CLIENT_ORIGIN is set. */
export const corsMiddleware = env.clientOrigins.length
  ? cors({ origin: env.clientOrigins, credentials: true })
  : (req, res, next) => next();
