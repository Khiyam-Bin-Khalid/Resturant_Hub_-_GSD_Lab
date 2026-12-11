import { Counter } from '../models/counter.model.js';
import { Menu } from '../models/menu.model.js';
import { Restaurant } from '../models/restaurant.model.js';
import { formatRestaurantId } from '../utils/restaurantId.js';
import { deleteRestaurantImages } from './storage.service.js';
import { logActivity } from './activity.client.js';
import { notifyDisplays } from './display.client.js';

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function listRestaurants({ search, subscription } = {}) {
  const filter = {};
  const q = String(search || '').trim();
  if (q) {
    const rx = new RegExp(escapeRegex(q), 'i');
    filter.$or = [{ name: rx }, { restaurantId: rx }];
  }
  if (['active', 'paused'].includes(subscription)) filter.subscriptionStatus = subscription;
  return Restaurant.find(filter).sort({ restaurantId: 1 }).populate('activeMenu');
}

/** Preview only; the ID is reserved atomically on create. */
export async function peekNextRestaurantId() {
  const c = await Counter.findById('restaurant');
  return formatRestaurantId((c?.seq || 0) + 1);
}

export async function createRestaurant({ name, subscriptionStatus }) {
  const counter = await Counter.findByIdAndUpdate('restaurant', { $inc: { seq: 1 } }, { new: true, upsert: true });
  const restaurant = await Restaurant.create({
    restaurantId: formatRestaurantId(counter.seq),
    name,
    subscriptionStatus: subscriptionStatus === 'paused' ? 'paused' : 'active',
  });
  await logActivity(restaurant.restaurantId, 'Restaurant created', name);
  return restaurant;
}

export async function renameRestaurant(restaurant, name) {
  const old = restaurant.name;
  restaurant.name = name;
  await restaurant.save();
  await logActivity(restaurant.restaurantId, 'Restaurant renamed', `${old} → ${name}`);
  await notifyDisplays(restaurant.restaurantId);
  return restaurant;
}

/** Removes the record, all menu versions and every cloud object of this restaurant. */
export async function deleteRestaurant(restaurant) {
  await deleteRestaurantImages(restaurant.restaurantId);
  await Menu.deleteMany({ restaurant: restaurant._id });
  await restaurant.deleteOne();
  await logActivity(restaurant.restaurantId, 'Restaurant deleted', restaurant.name, 'Applied');
  await notifyDisplays(restaurant.restaurantId);
}

export async function setSubscription(restaurant, status) {
  if (restaurant.subscriptionStatus === status) return restaurant;
  restaurant.subscriptionStatus = status;
  restaurant.subscriptionChangedAt = new Date();
  await restaurant.save();
  await logActivity(
    restaurant.restaurantId,
    status === 'active' ? 'Subscription activated' : 'Subscription deactivated',
    status === 'active' ? 'Display access restored' : 'Display access paused',
    'Applied',
  );
  await notifyDisplays(restaurant.restaurantId);
  return restaurant;
}
