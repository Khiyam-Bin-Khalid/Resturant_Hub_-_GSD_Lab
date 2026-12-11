import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import { env } from './config/env.js';
import healthRoutes from './routes/health.routes.js';
import { corsMiddleware } from './middleware/cors.middleware.js';
import { systemHealthRoutes } from './routes/health.routes.js';
import proxyRoutes from './routes/proxy.routes.js';
import { notFound, errorHandler } from './middleware/error.middleware.js';

const app = express();

/* ---------- Global middleware ---------- */
app.set('trust proxy', env.trustProxy); // Nginx and the gateway sit in front
app.disable('x-powered-by');
app.use(helmet());
app.use(cookieParser());
app.use(
  morgan(`[${env.serviceName}] :method :url :status :response-time ms`, {
    skip: (req) => req.originalUrl.startsWith('/health') || req.originalUrl.endsWith('/stream'),
  }),
);

/* ---------- Routes ---------- */
app.use('/health', healthRoutes);
app.use(corsMiddleware);
app.use('/api/health', systemHealthRoutes);
app.use(proxyRoutes);

/* ---------- Errors ---------- */
app.use(notFound);
app.use(errorHandler);

export default app;
