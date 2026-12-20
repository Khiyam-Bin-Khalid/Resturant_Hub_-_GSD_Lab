import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import { env } from './config/env.js';
import healthRoutes from './routes/health.routes.js';
import restaurantRoutes from './routes/restaurant.routes.js';
import boardRoutes from './routes/board.routes.js';
import uploadRoutes from './routes/upload.routes.js';
import subscriptionRoutes from './routes/subscription.routes.js';
import notificationRoutes from './routes/notification.routes.js';
import internalRoutes from './routes/internal.routes.js';
import { notFound, errorHandler } from './middleware/error.middleware.js';

const app = express();

/* ---------- Global middleware ---------- */
app.set('trust proxy', env.trustProxy); // Nginx and the gateway sit in front
app.disable('x-powered-by');
app.use(helmet());
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());
app.use(
  morgan(`[${env.serviceName}] :method :url :status :response-time ms`, {
    skip: (req) => req.originalUrl.startsWith('/health') || req.originalUrl.endsWith('/stream'),
  }),
);

/* ---------- Routes ---------- */
app.use('/health', healthRoutes);
app.use('/api/restaurants', restaurantRoutes);
app.use('/api/menu', boardRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/subscriptions', subscriptionRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/internal', internalRoutes);

/* ---------- Errors ---------- */
app.use(notFound);
app.use(errorHandler);

export default app;
