import cron from 'node-cron';
import { env } from '../config/env.js';
import { Restaurant } from '../models/restaurant.model.js';
import { Subscription } from '../models/subscription.model.js';
import { longDate } from '../utils/dates.js';
import { logActivity } from './activity.client.js';
import { notifyDisplays } from './display.client.js';
import { notify } from './notification.service.js';

const lapsed = () => ({ subscriptionStatus: { $in: ['active', 'paused'] }, subscriptionEndsAt: { $ne: null, $lte: new Date() } });

/**
 * Records one expiry: notifications, subscription record, restaurant status, then the screens.
 * Every step can be repeated safely and the status changes last, so an interrupted run is simply
 * picked up again by the next one, without duplicate notifications.
 */
async function expire(restaurant) {
  const { restaurantId, name, subscriptionEndsAt: endDate } = restaurant;
  const subscription = await Subscription.findOneAndUpdate(
    { restaurantId, isCurrent: true, endDate: { $lte: new Date() } },
    { $set: { status: 'expired' } },
    { returnDocument: 'after' },
  );
  const key = subscription?._id || `${restaurantId}:${endDate.getTime()}`;
  const details = [
    { label: 'Restaurant Name', value: name },
    { label: 'Restaurant ID', value: restaurantId },
    { label: 'Subscription Plan', value: subscription?.planName || restaurant.planName || 'Not recorded' },
    { label: 'Expiry Date', value: longDate(endDate) },
    { label: 'Status', value: 'Expired' },
  ];
  const common = { restaurantId, notificationType: 'subscription_expired', title: 'Subscription Expired' };
  await notify({
    ...common,
    dedupeKey: `expired:${key}:admin`,
    audience: 'admin',
    message: `${name}’s subscription has ended and its display is disabled.`,
    details: [...details, { label: 'Required Action', value: 'Renew Subscription' }],
  });
  await notify({
    ...common,
    dedupeKey: `expired:${key}:manager`,
    audience: 'manager',
    message: 'Your subscription has ended and your customer display is off. Choose a plan to request a renewal.',
    details,
  });
  const done = await Restaurant.updateOne(
    { _id: restaurant._id, ...lapsed() }, // not renewed in the meantime
    { $set: { subscriptionStatus: 'expired', subscriptionChangedAt: new Date() } },
  );
  if (!done.modifiedCount) return;
  await logActivity(restaurantId, 'Subscription expired', `Ended ${longDate(endDate)} · display disabled`, 'Applied');
  await notifyDisplays(restaurantId);
}

/** Expires every lapsed subscription, or only one restaurant's. */
export async function expireLapsed(restaurantId) {
  const due = await Restaurant.find({ ...lapsed(), ...(restaurantId ? { restaurantId } : {}) });
  for (const restaurant of due) {
    try {
      await expire(restaurant);
    } catch (err) {
      console.error(`[${env.serviceName}] could not expire ${restaurant.restaurantId}:`, err.message);
    }
  }
  return due.length;
}

/** Once at start-up (covers downtime), then on schedule. Displays check the date themselves too. */
export function startExpiryJob() {
  const run = () => expireLapsed().catch((err) => console.error(`[${env.serviceName}] expiry job:`, err.message));
  run();
  return cron.schedule(env.expiryCron, run, { noOverlap: true, timezone: 'UTC' });
}
