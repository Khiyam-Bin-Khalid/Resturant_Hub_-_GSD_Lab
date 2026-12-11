import { callService } from '../utils/serviceClient.js';
import { serializeMenu, serializeRestaurant } from '../utils/serializers.js';
import {
  createRestaurant,
  deleteRestaurant,
  listRestaurants,
  peekNextRestaurantId,
  renameRestaurant,
} from '../services/restaurant.service.js';
import { findDraft, findHistory } from '../services/menu.service.js';
import { countConnectedDisplays } from '../services/display.client.js';

/** GET /api/restaurants?search=&subscription= */
export async function list(req, res) {
  const restaurants = await listRestaurants(req.query);
  res.json({ restaurants: restaurants.map(serializeRestaurant) });
}

/** GET /api/restaurants/next-id */
export async function nextId(req, res) {
  res.json({ restaurantId: await peekNextRestaurantId() });
}

/** POST /api/restaurants */
export async function create(req, res) {
  const restaurant = await createRestaurant(req.body);
  res.status(201).json({ restaurant: serializeRestaurant(restaurant) });
}

/** GET /api/restaurants/:rid  (detail with draft, version history and live screen count) */
export async function detail(req, res) {
  const r = req.restaurant;
  const [draft, history, connectedDisplays] = await Promise.all([
    findDraft(r),
    findHistory(r),
    countConnectedDisplays(r.restaurantId),
  ]);
  res.json({
    restaurant: serializeRestaurant(r),
    draft: serializeMenu(draft),
    history: history.map(serializeMenu),
    connectedDisplays,
  });
}

/** PATCH /api/restaurants/:rid */
export async function rename(req, res) {
  const restaurant = await renameRestaurant(req.restaurant, req.body.name);
  res.json({ restaurant: serializeRestaurant(restaurant) });
}

/** DELETE /api/restaurants/:rid */
export async function remove(req, res) {
  await deleteRestaurant(req.restaurant);
  res.json({ ok: true });
}

/** GET /api/restaurants/:rid/activity  (data owned by activity-service) */
export async function activity(req, res) {
  res.json(await callService('activity', `/internal/activity?restaurantId=${req.restaurant.restaurantId}&limit=50`));
}
