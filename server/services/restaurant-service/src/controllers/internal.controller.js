import { normaliseRestaurantId } from '../utils/restaurantId.js';
import { Restaurant } from '../models/restaurant.model.js';
import { HttpError } from '../utils/httpError.js';
import { buildDisplayState, recordHeartbeat } from '../services/displayState.service.js';
import { getStats, getStorageStats } from '../services/stats.service.js';

/** GET /internal/display-state/:rid   (display-service) */
export async function displayState(req, res) {
  res.json(await buildDisplayState(normaliseRestaurantId(req.params.rid)));
}

/** GET /internal/restaurants/:rid   (auth-service, before creating a manager account) */
export async function restaurantExists(req, res) {
  const r = await Restaurant.findOne({ restaurantId: normaliseRestaurantId(req.params.rid) }).lean();
  if (!r) throw new HttpError(404, 'Restaurant not found');
  res.json({ restaurantId: r.restaurantId, name: r.name });
}

/** POST /internal/restaurants/:rid/heartbeat   (display-service) */
export async function heartbeat(req, res) {
  await recordHeartbeat(normaliseRestaurantId(req.params.rid));
  res.json({ ok: true });
}

/** GET /internal/stats   (monitoring-service) */
export async function stats(req, res) {
  res.json(await getStats());
}

/** GET /internal/storage-stats   (monitoring-service) */
export async function storageStats(req, res) {
  res.json(await getStorageStats());
}
