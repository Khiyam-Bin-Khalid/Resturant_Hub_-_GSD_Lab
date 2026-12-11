import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';

import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import { Admin } from './models/index.js';
import { errorHandler, notFound } from './middleware/errors.js';
import { startMonitoring } from './services/metrics.js';
import authRoutes from './routes/auth.js';
import restaurantRoutes from './routes/restaurants.js';
import displayRoutes from './routes/display.js';
import systemRoutes from './routes/system.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

app.set('trust proxy', 1); // behind Nginx
app.disable('x-powered-by');

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        imgSrc: ["'self'", 'data:', 'blob:', 'https://res.cloudinary.com'],
        styleSrc: ["'self'", "'unsafe-inline'"],
        fontSrc: ["'self'", 'data:'],
        connectSrc: ["'self'"],
        upgradeInsecureRequests: null,
      },
    },
    crossOriginEmbedderPolicy: false,
  }),
);
if (env.clientOrigins.length) app.use(cors({ origin: env.clientOrigins, credentials: true }));
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());
app.use(morgan(env.isProd ? 'combined' : 'dev', { skip: (req) => req.path.endsWith('/stream') }));

/* ---------- REST API ---------- */
app.use('/api/auth', authRoutes);
app.use('/api/display', displayRoutes);
app.use('/api/restaurants', restaurantRoutes);
app.use('/api', systemRoutes);
app.use('/api', notFound);

/* ---------- Serve the built React app (production / Docker) ---------- */
const clientDist = process.env.CLIENT_DIST || path.resolve(__dirname, '../../client/dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist, { index: false, maxAge: '1h' }));
  app.get(/^\/(?!api\/).*/, (req, res) => res.sendFile(path.join(clientDist, 'index.html')));
}

app.use(errorHandler);

async function ensureAdmin() {
  const passwordHash = await bcrypt.hash(env.admin.password, 12);
  await Admin.findOneAndUpdate(
    { email: env.admin.email },
    { $set: { passwordHash, name: env.admin.name } },
    { upsert: true },
  );
  console.log(`[auth] Administrator account ready: ${env.admin.email}`);
}

async function start() {
  await connectDB();
  await ensureAdmin();
  startMonitoring();
  const server = app.listen(env.port, () => console.log(`[server] Restaurant HUB API listening on :${env.port}`));

  const shutdown = (sig) => {
    console.log(`[server] ${sig} received, shutting down`);
    server.close(() => mongoose.connection.close().finally(() => process.exit(0)));
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

start().catch((err) => {
  console.error('[server] Failed to start:', err);
  process.exit(1);
});
