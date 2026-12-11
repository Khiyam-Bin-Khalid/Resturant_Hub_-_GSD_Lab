import { Restaurant } from '../models/index.js';
import { publish } from './realtime.js';
import { env } from '../config/env.js';

/**
 * The public, read-only view a customer display receives.
 * state: 'ready' | 'no_menu' | 'paused' | 'not_found'
 */
export async function buildDisplayState(restaurantId) {
  const r = await Restaurant.findOne({ restaurantId }).populate('activeMenu').lean();
  if (!r) return { state: 'not_found', restaurantId, pollSeconds: env.pollSeconds };

  const base = {
    restaurantId: r.restaurantId,
    name: r.name,
    pollSeconds: env.pollSeconds,
    lastMenuUpdate: r.lastMenuUpdate,
  };

  if (r.subscriptionStatus !== 'active') return { ...base, state: 'paused', menu: null };
  if (!r.activeMenu) return { ...base, state: 'no_menu', menu: null };

  const m = r.activeMenu;
  return {
    ...base,
    state: 'ready',
    menu: {
      version: m.version,
      imageUrl: m.imageUrl,
      width: m.width,
      height: m.height,
      publishedAt: m.publishedAt,
    },
  };
}

/** Push the latest state to every display connected for this restaurant only. */
export async function notifyDisplays(restaurantId) {
  const state = await buildDisplayState(restaurantId);
  return publish(restaurantId, 'update', state);
}
