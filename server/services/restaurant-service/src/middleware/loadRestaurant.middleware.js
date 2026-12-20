import { Restaurant } from '../models/restaurant.model.js';
import { HttpError } from '../utils/httpError.js';
import { ID_PATTERN } from '../utils/restaurantId.js';
import { isManager } from './auth.middleware.js';

/**
 * The single place where restaurant ownership is enforced: whatever ID the browser sent,
 * a manager only ever gets their own restaurant. Run after requireAuth.
 */
async function load(req, requestedId) {
  const id = String(requestedId || '').toUpperCase();
  if (isManager(req) && id !== req.user.restaurantId) throw new HttpError(403, 'You can only manage your own restaurant.');
  if (!ID_PATTERN.test(id)) throw new HttpError(404, 'Restaurant not found');
  const restaurant = await Restaurant.findOne({ restaurantId: id }).populate('activeMenu');
  if (!restaurant) throw new HttpError(404, 'Restaurant not found');
  req.restaurant = restaurant;
}

/** For /:rid routes: loads the restaurant (with its live menu image) into req.restaurant. */
export const loadRestaurant = (req, res, next) => load(req, req.params.rid).then(() => next(), next);

/**
 * For routes without an ID in the path (/api/menu/items, /api/upload/background). Managers don't
 * need to send one; the super admin names the restaurant with ?restaurantId= or in the body.
 */
export function loadTargetRestaurant(req, res, next) {
  const given = req.query.restaurantId || req.body?.restaurantId;
  if (!given && !isManager(req)) return next(new HttpError(400, 'restaurantId is required'));
  return load(req, given || req.user.restaurantId).then(() => next(), next);
}
