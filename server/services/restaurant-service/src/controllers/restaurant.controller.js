import { callService } from '../utils/serviceClient.js';
import { serializeMenu, serializeRestaurant } from '../utils/serializers.js';
import {
  createRestaurant,
  deleteRestaurant,
  listRestaurants,
  peekNextRestaurantId,
  removeBackground,
  setBackground,
  updateProfile,
} from '../services/restaurant.service.js';
import { activateFirstPlan } from '../services/subscription.service.js';
import { HttpError } from '../utils/httpError.js';
import { isManager } from '../middleware/auth.middleware.js';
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

/** POST /api/restaurants  { name, durationMonths?, paymentAmount?, paymentStatus? }: with a plan, it starts active */
export async function create(req, res) {
  const restaurant = await createRestaurant(req.body);
  if (req.durationMonths) {
    await activateFirstPlan(restaurant, { durationMonths: req.durationMonths, payment: req.payment, by: req.user.email });
  }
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

/** PATCH or PUT /api/restaurants/:rid  { name?, nameLocked?, display? } */
export async function update(req, res) {
  const { name, nameLocked } = req.profile;
  if (isManager(req)) {
    if (nameLocked !== undefined) throw new HttpError(403, 'Only the administrator can lock the restaurant name.');
    if (name !== undefined && name !== req.restaurant.name && req.restaurant.nameLocked) {
      throw new HttpError(403, 'The administrator has locked the restaurant name.');
    }
  }
  const restaurant = await updateProfile(req.restaurant, req.profile);
  res.json({ restaurant: serializeRestaurant(restaurant) });
}

/** PUT /api/restaurants/:rid/background  or  POST /api/upload/background  (multipart "image") */
export async function uploadBackground(req, res) {
  res.json({ restaurant: serializeRestaurant(await setBackground(req.restaurant, req.file)) });
}

/** DELETE /api/restaurants/:rid/background */
export async function deleteBackground(req, res) {
  res.json({ restaurant: serializeRestaurant(await removeBackground(req.restaurant)) });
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
