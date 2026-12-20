import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { Menu } from '../models/menu.model.js';
import { Restaurant } from '../models/restaurant.model.js';
import { SubscriptionRequest } from '../models/subscriptionRequest.model.js';
import { ONLINE_WINDOW_MS } from '../utils/serializers.js';
import { subscriptionFilter } from '../utils/subscription.js';

/** Dashboard counters (for monitoring-service's overview). */
export async function getStats() {
  const since = new Date(Date.now() - ONLINE_WINDOW_MS);
  const [restaurants, activeSubscriptions, expiredSubscriptions, pendingRequests, publishedMenus, onlineDisplays] = await Promise.all([
    Restaurant.countDocuments(),
    Restaurant.countDocuments(subscriptionFilter('active')),
    Restaurant.countDocuments(subscriptionFilter('expired')),
    SubscriptionRequest.countDocuments({ requestStatus: 'pending' }),
    Restaurant.countDocuments({ $or: [{ activeMenu: { $ne: null } }, { boardItemCount: { $gt: 0 } }] }),
    Restaurant.countDocuments({ displayLastSeen: { $gte: since } }),
  ]);
  return { restaurants, activeSubscriptions, expiredSubscriptions, pendingRequests, publishedMenus, onlineDisplays };
}

/** Storage and database facts for the Cloud resources page. */
export async function getStorageStats() {
  const sum = (field) => [{ $group: { _id: null, count: { $sum: 1 }, total: { $sum: field } } }];
  const [menus, backgrounds] = await Promise.all([
    Menu.aggregate(sum('$bytes')),
    Restaurant.aggregate([{ $match: { backgroundImage: { $ne: null } } }, ...sum('$backgroundImage.bytes')]),
  ]);
  const total = (key) => (menus[0]?.[key] || 0) + (backgrounds[0]?.[key] || 0);
  const conn = mongoose.connection;
  return {
    storage: {
      service: 'Amazon S3',
      cloudName: `${env.s3.bucket} (${env.s3.region})`,
      folder: `${env.s3.prefix}/menus`,
      objects: total('count'),
      bytes: total('total'),
    },
    database: {
      host: conn.host,
      name: conn.name,
      state: conn.readyState === 1 ? 'connected' : 'disconnected',
      collections: ['restaurants', 'menus', 'menuboards', 'plans', 'subscriptions', 'subscriptionRequests', 'notifications', 'counters'],
    },
  };
}
