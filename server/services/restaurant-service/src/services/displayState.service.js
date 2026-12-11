import { env } from '../config/env.js';
import { Restaurant } from '../models/restaurant.model.js';

/**
 * The public, read-only view a customer display receives.
 * state: 'ready' | 'no_menu' | 'paused' | 'not_found'
 */
export async function buildDisplayState(restaurantId) {
  const r = await Restaurant.findOne({ restaurantId }).populate('activeMenu').lean();
  if (!r) return { state: 'not_found', restaurantId, pollSeconds: env.pollSeconds };

  const base = { restaurantId: r.restaurantId, name: r.name, pollSeconds: env.pollSeconds, lastMenuUpdate: r.lastMenuUpdate };
  if (r.subscriptionStatus !== 'active') return { ...base, state: 'paused', menu: null };
  if (!r.activeMenu) return { ...base, state: 'no_menu', menu: null };

  const m = r.activeMenu;
  return {
    ...base,
    state: 'ready',
    menu: { version: m.version, imageUrl: m.imageUrl, width: m.width, height: m.height, publishedAt: m.publishedAt },
  };
}

/** A screen checked in (display-service throttles; at most one write per 10 s here too). */
export function recordHeartbeat(restaurantId) {
  return Restaurant.updateOne(
    {
      restaurantId,
      $or: [{ displayLastSeen: null }, { displayLastSeen: { $lt: new Date(Date.now() - 10_000) } }],
    },
    { $set: { displayLastSeen: new Date() } },
  );
}
