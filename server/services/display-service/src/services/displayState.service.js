import { env } from '../config/env.js';
import { callService } from '../utils/serviceClient.js';

/**
 * Display state comes from restaurant-service. The last known state per restaurant is kept
 * in memory: if restaurant-service is briefly unavailable, screens keep their menu
 * (marked stale) instead of showing an error, but never past the subscription's expiry date.
 */
const cache = new Map(); // restaurantId -> state

export function remember(restaurantId, state) {
  if (state.state === 'not_found') cache.delete(restaurantId);
  else cache.set(restaurantId, state);
}

export async function getDisplayState(restaurantId) {
  try {
    const state = await callService('restaurant', `/internal/display-state/${restaurantId}`, { timeout: 4000 });
    remember(restaurantId, state);
    return state;
  } catch (err) {
    const cached = cache.get(restaurantId);
    if (cached) {
      const lapsed = cached.validUntil && new Date(cached.validUntil) <= new Date();
      return { ...cached, ...(lapsed ? { state: 'expired', menu: null, board: null } : {}), stale: true };
    }
    throw err;
  }
}

/** Screens check in often; forward at most one heartbeat per restaurant every 10 seconds. */
const lastBeat = new Map();
export function heartbeat(restaurantId) {
  const now = Date.now();
  if (now - (lastBeat.get(restaurantId) || 0) < env.heartbeatThrottleMs) return;
  lastBeat.set(restaurantId, now);
  callService('restaurant', `/internal/restaurants/${restaurantId}/heartbeat`, { method: 'POST', timeout: 3000 }).catch(() => {});
}
