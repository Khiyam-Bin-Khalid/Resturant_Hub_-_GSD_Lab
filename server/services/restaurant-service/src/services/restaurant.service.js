import { Counter } from '../models/counter.model.js';
import { Menu } from '../models/menu.model.js';
import { MenuBoard } from '../models/menuBoard.model.js';
import { Notification } from '../models/notification.model.js';
import { Restaurant } from '../models/restaurant.model.js';
import { Subscription } from '../models/subscription.model.js';
import { SubscriptionRequest } from '../models/subscriptionRequest.model.js';
import { formatRestaurantId } from '../utils/restaurantId.js';
import { callService } from '../utils/serviceClient.js';
import { subscriptionFilter } from '../utils/subscription.js';
import { deleteImage, deleteRestaurantImages, uploadImage } from './storage.service.js';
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
  if (['none', 'active', 'paused', 'expired'].includes(subscription)) filter.$and = [subscriptionFilter(subscription)];
  return Restaurant.find(filter).sort({ restaurantId: 1 }).populate('activeMenu');
}

/** Preview only; the ID is reserved atomically on create. */
export async function peekNextRestaurantId() {
  const c = await Counter.findById('restaurant');
  return formatRestaurantId((c?.seq || 0) + 1);
}

/** New restaurants start without a subscription: the display turns on when a plan is activated. */
export async function createRestaurant({ name }) {
  const counter = await Counter.findByIdAndUpdate('restaurant', { $inc: { seq: 1 } }, { returnDocument: 'after', upsert: true });
  const restaurant = await Restaurant.create({ restaurantId: formatRestaurantId(counter.seq), name });
  await logActivity(restaurant.restaurantId, 'Restaurant created', name);
  return restaurant;
}

/** Name, name lock and display customization; only the fields given change. */
export async function updateProfile(restaurant, { name, nameLocked, display }) {
  const events = [];
  if (name !== undefined && name !== restaurant.name) {
    events.push(['Restaurant renamed', `${restaurant.name} → ${name}`]);
    restaurant.name = name;
  }
  if (nameLocked !== undefined && nameLocked !== restaurant.nameLocked) {
    events.push(['Restaurant name ' + (nameLocked ? 'locked' : 'unlocked'), 'For the restaurant manager']);
    restaurant.nameLocked = nameLocked;
  }
  if (display && Object.keys(display).length) {
    for (const [k, v] of Object.entries(display)) restaurant.set(`display.${k}`, v);
    if (restaurant.isModified('display')) events.push(['Display settings saved', Object.keys(display).join(', ')]);
  }
  if (!events.length) return restaurant;
  await restaurant.save();
  for (const [event, details] of events) await logActivity(restaurant.restaurantId, event, details);
  await notifyDisplays(restaurant.restaurantId);
  return restaurant;
}

/** Uploads the new background first; the old object is deleted only once the new one is saved. */
export async function setBackground(restaurant, file) {
  const old = restaurant.backgroundImage?.storageKey;
  const image = await uploadImage(file.buffer, {
    restaurantId: restaurant.restaurantId,
    folder: 'background',
    name: 'background',
    mimeType: file.mimetype,
  });
  restaurant.backgroundImage = {
    url: image.secure_url,
    storageKey: image.public_id,
    originalName: file.originalname,
    bytes: image.bytes,
    uploadedAt: new Date(),
  };
  await restaurant.save();
  if (old) await deleteImage(old).catch(() => {});
  await logActivity(restaurant.restaurantId, old ? 'Background image replaced' : 'Background image uploaded', file.originalname);
  await notifyDisplays(restaurant.restaurantId);
  return restaurant;
}

export async function removeBackground(restaurant) {
  const old = restaurant.backgroundImage?.storageKey;
  if (!old) return restaurant;
  restaurant.backgroundImage = null;
  await restaurant.save();
  await deleteImage(old).catch(() => {});
  await logActivity(restaurant.restaurantId, 'Background image removed', '', 'Applied');
  await notifyDisplays(restaurant.restaurantId);
  return restaurant;
}

/** Removes the record, menus, images, subscriptions, notifications and manager logins of this restaurant. */
export async function deleteRestaurant(restaurant) {
  const { restaurantId } = restaurant;
  await deleteRestaurantImages(restaurantId);
  await Promise.all([
    Menu.deleteMany({ restaurant: restaurant._id }),
    ...[MenuBoard, Subscription, SubscriptionRequest, Notification].map((Model) => Model.deleteMany({ restaurantId })),
  ]);
  await restaurant.deleteOne();
  // IDs are never reused, so a login that survives a failure here has nothing left to manage.
  await callService('auth', `/internal/restaurants/${restaurantId}/managers`, { method: 'DELETE' }).catch((err) =>
    console.warn(`[restaurant-service] manager accounts of ${restaurantId} not removed: ${err.message}`),
  );
  await logActivity(restaurantId, 'Restaurant deleted', restaurant.name, 'Applied');
  await notifyDisplays(restaurantId);
}
