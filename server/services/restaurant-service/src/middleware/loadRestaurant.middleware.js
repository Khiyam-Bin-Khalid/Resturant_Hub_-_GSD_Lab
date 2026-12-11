import { Restaurant } from '../models/restaurant.model.js';
import { HttpError } from '../utils/httpError.js';
import { ID_PATTERN } from '../utils/restaurantId.js';

/** Route middleware for /:rid routes: loads the restaurant (with its live menu) into req.restaurant. */
export async function loadRestaurant(req, res, next) {
  try {
    const id = String(req.params.rid).toUpperCase();
    if (!ID_PATTERN.test(id)) throw new HttpError(404, 'Restaurant not found');
    const restaurant = await Restaurant.findOne({ restaurantId: id }).populate('activeMenu');
    if (!restaurant) throw new HttpError(404, 'Restaurant not found');
    req.restaurant = restaurant;
    next();
  } catch (err) {
    next(err);
  }
}
