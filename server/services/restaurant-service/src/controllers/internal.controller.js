import { normaliseRestaurantId } from '../utils/restaurantId.js';
import { buildDisplayState, recordHeartbeat } from '../services/displayState.service.js';
import { getStats, getStorageStats } from '../services/stats.service.js';

/** GET /internal/display-state/:rid   (display-service) */
export async function displayState(req, res) {
  res.json(await buildDisplayState(normaliseRestaurantId(req.params.rid)));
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
