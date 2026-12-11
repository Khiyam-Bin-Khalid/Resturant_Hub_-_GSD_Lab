import { normaliseRestaurantId } from '../utils/restaurantId.js';
import { remember } from '../services/displayState.service.js';
import { connectionCount, connectionsByRestaurant, publish, totalConnections } from '../services/sse.service.js';

/** POST /internal/displays/:rid/notify  { state }   (restaurant-service, after every change) */
export function notify(req, res) {
  const rid = normaliseRestaurantId(req.params.rid);
  const { state } = req.body || {};
  if (!state) return res.status(400).json({ error: 'state is required' });
  remember(rid, state);
  res.json({ delivered: publish(rid, 'update', state) });
}

/** GET /internal/connections   (monitoring-service) */
export function connections(req, res) {
  res.json({ total: totalConnections(), byRestaurant: connectionsByRestaurant() });
}

/** GET /internal/connections/:rid   (restaurant-service) */
export function connectionsFor(req, res) {
  res.json({ count: connectionCount(normaliseRestaurantId(req.params.rid)) });
}
