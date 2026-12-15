import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { Menu } from '../models/menu.model.js';
import { Restaurant } from '../models/restaurant.model.js';
import { ONLINE_WINDOW_MS } from '../utils/serializers.js';

/** Dashboard counters (for monitoring-service's overview). */
export async function getStats() {
  const since = new Date(Date.now() - ONLINE_WINDOW_MS);
  const [restaurants, activeSubscriptions, publishedMenus, onlineDisplays] = await Promise.all([
    Restaurant.countDocuments(),
    Restaurant.countDocuments({ subscriptionStatus: 'active' }),
    Restaurant.countDocuments({ activeMenu: { $ne: null } }),
    Restaurant.countDocuments({ displayLastSeen: { $gte: since } }),
  ]);
  return { restaurants, activeSubscriptions, publishedMenus, onlineDisplays };
}

/** Storage and database facts for the Cloud resources page. */
export async function getStorageStats() {
  const [objects, agg] = await Promise.all([
    Menu.countDocuments(),
    Menu.aggregate([{ $group: { _id: null, total: { $sum: '$bytes' } } }]),
  ]);
  const conn = mongoose.connection;
  return {
    storage: {
      service: 'Amazon S3',
      cloudName: `${env.s3.bucket} (${env.s3.region})`,
      folder: `${env.s3.prefix}/menus`,
      objects,
      bytes: agg[0]?.total || 0,
    },
    database: {
      host: conn.host,
      name: conn.name,
      state: conn.readyState === 1 ? 'connected' : 'disconnected',
      collections: ['restaurants', 'menus', 'counters'],
    },
  };
}
