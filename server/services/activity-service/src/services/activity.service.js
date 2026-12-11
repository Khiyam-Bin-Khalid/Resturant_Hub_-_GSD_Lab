import { Activity } from '../models/activity.model.js';

export function recordActivity({ restaurantId = null, event, details = '', result = 'Success' }) {
  return Activity.create({ restaurantId, event, details, result });
}

/** Newest first; optional restaurant filter; at most 500 rows. */
export function findActivity({ restaurantId, limit } = {}) {
  const filter = restaurantId ? { restaurantId: String(restaurantId).toUpperCase().slice(0, 20) } : {};
  return Activity.find(filter)
    .sort({ createdAt: -1 })
    .limit(Math.min(Number(limit) || 100, 500))
    .lean();
}
