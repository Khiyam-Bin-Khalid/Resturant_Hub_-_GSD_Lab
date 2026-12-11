import { Router } from 'express';
import mongoose from 'mongoose';
import { Activity, Restaurant, Menu } from '../models/index.js';
import { requireAdmin } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errors.js';
import { getMetrics, runHealthChecks } from '../services/metrics.js';
import { ONLINE_WINDOW_MS } from '../services/serialize.js';
import { totalConnections } from '../services/realtime.js';
import { env } from '../config/env.js';

const router = Router();

/** Public health endpoint for load balancers, uptime monitors and Docker HEALTHCHECK. */
router.get(
  '/health',
  asyncHandler(async (req, res) => {
    const dbUp = mongoose.connection.readyState === 1;
    res.status(dbUp ? 200 : 503).json({
      status: dbUp ? 'ok' : 'degraded',
      uptimeSeconds: Math.round(process.uptime()),
      database: dbUp ? 'connected' : 'disconnected',
      time: new Date().toISOString(),
    });
  }),
);

router.use(requireAdmin);

router.get(
  '/overview',
  asyncHandler(async (req, res) => {
    const since = new Date(Date.now() - ONLINE_WINDOW_MS);
    const [restaurants, active, published, online, recent] = await Promise.all([
      Restaurant.countDocuments(),
      Restaurant.countDocuments({ subscriptionStatus: 'active' }),
      Restaurant.countDocuments({ activeMenu: { $ne: null } }),
      Restaurant.countDocuments({ displayLastSeen: { $gte: since } }),
      Activity.find().sort({ createdAt: -1 }).limit(5),
    ]);
    res.json({
      stats: { restaurants, activeSubscriptions: active, publishedMenus: published, onlineDisplays: online },
      recentActivity: recent,
      health: getMetrics().health,
      pollSeconds: env.pollSeconds,
    });
  }),
);

router.get(
  '/activity',
  asyncHandler(async (req, res) => {
    const filter = {};
    if (req.query.restaurantId) filter.restaurantId = String(req.query.restaurantId).toUpperCase();
    const limit = Math.min(Number(req.query.limit) || 100, 500);
    const items = await Activity.find(filter).sort({ createdAt: -1 }).limit(limit);
    res.json({ activity: items });
  }),
);

router.get('/monitoring', (req, res) => {
  res.json({ ...getMetrics(), liveStreams: totalConnections(), pollSeconds: env.pollSeconds });
});

router.post(
  '/monitoring/check',
  asyncHandler(async (req, res) => {
    res.json({ health: await runHealthChecks() });
  }),
);

router.get(
  '/cloud',
  asyncHandler(async (req, res) => {
    const metrics = getMetrics();
    const [menuObjects, storageBytes] = await Promise.all([
      Menu.countDocuments(),
      Menu.aggregate([{ $group: { _id: null, total: { $sum: '$bytes' } } }]),
    ]);
    const conn = mongoose.connection;
    res.json({
      provider: env.cloud.provider,
      vm: {
        name: env.cloud.vmName,
        details: env.cloud.vmDetails,
        hostname: metrics.host.hostname,
        platform: metrics.host.platform,
        cpus: metrics.host.cpus,
        inContainer: metrics.host.inContainer,
        uptimeSeconds: metrics.host.uptimeSeconds,
      },
      database: {
        service: 'MongoDB Atlas',
        host: conn.host,
        name: conn.name,
        state: conn.readyState === 1 ? 'connected' : 'disconnected',
        collections: ['restaurants', 'menus', 'activities', 'admins', 'counters'],
      },
      storage: {
        service: 'Cloudinary',
        cloudName: env.cloudinary.cloudName,
        folder: `${env.cloudinary.folder}/menus`,
        objects: menuObjects,
        bytes: storageBytes[0]?.total || 0,
      },
      health: metrics.health,
      pollSeconds: env.pollSeconds,
    });
  }),
);

export default router;
