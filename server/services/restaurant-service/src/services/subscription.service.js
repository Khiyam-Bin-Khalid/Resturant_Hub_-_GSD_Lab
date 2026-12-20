import { Plan } from '../models/plan.model.js';
import { Restaurant } from '../models/restaurant.model.js';
import { Subscription } from '../models/subscription.model.js';
import { SubscriptionRequest } from '../models/subscriptionRequest.model.js';
import { addMonths, longDate } from '../utils/dates.js';
import { HttpError } from '../utils/httpError.js';
import { ID_PATTERN } from '../utils/restaurantId.js';
import { effectiveSubscriptionStatus, subscriptionFilter } from '../utils/subscription.js';
import { logActivity } from './activity.client.js';
import { notifyDisplays } from './display.client.js';
import { notify, resolveForAdmin } from './notification.service.js';

/* ---------- Plans ---------- */

const DEFAULT_PLANS = [
  { durationMonths: 3, name: 'Basic' },
  { durationMonths: 6, name: 'Standard' },
  { durationMonths: 9, name: 'Extended' },
  { durationMonths: 12, name: 'Annual' },
];

/** Creates missing plans on start-up, without prices: the super admin sets those. */
export async function ensurePlans() {
  for (const p of DEFAULT_PLANS) {
    await Plan.updateOne({ durationMonths: p.durationMonths }, { $setOnInsert: { name: p.name, price: null } }, { upsert: true });
  }
}

export const listPlans = () => Plan.find().sort({ durationMonths: 1 });

async function findPlan(durationMonths) {
  const plan = await Plan.findOne({ durationMonths });
  if (!plan) throw new HttpError(404, 'Plan not found');
  return plan;
}

export async function updatePlan(durationMonths, fields) {
  const plan = await findPlan(durationMonths);
  plan.set(fields);
  await plan.save();
  await logActivity(null, 'Subscription plan updated', `${plan.name} · ${plan.durationMonths} months · ${plan.price ?? 'no price'}`, 'Applied');
  return plan;
}

/* ---------- Reading ---------- */

export const currentSubscription = (restaurantId) => Subscription.findOne({ restaurantId, isCurrent: true });
export const subscriptionHistory = (restaurantId) => Subscription.find({ restaurantId }).sort({ createdAt: -1 }).limit(100);
export const pendingRequest = (restaurantId) => SubscriptionRequest.findOne({ restaurantId, requestStatus: 'pending' });

/** Every restaurant with its current subscription and pending request (super admin overview). */
export async function listSubscriptions({ status } = {}) {
  const filter = ['none', 'active', 'paused', 'expired'].includes(status) ? subscriptionFilter(status) : {};
  const restaurants = await Restaurant.find(filter).sort({ restaurantId: 1 }).populate('activeMenu');
  const ids = { restaurantId: { $in: restaurants.map((r) => r.restaurantId) } };
  const [current, pending] = await Promise.all([
    Subscription.find({ ...ids, isCurrent: true }),
    SubscriptionRequest.find({ ...ids, requestStatus: 'pending' }),
  ]);
  const by = (list) => new Map(list.map((x) => [x.restaurantId, x]));
  const currentBy = by(current);
  const pendingBy = by(pending);
  return restaurants.map((restaurant) => ({
    restaurant,
    subscription: currentBy.get(restaurant.restaurantId) || null,
    request: pendingBy.get(restaurant.restaurantId) || null,
  }));
}

/* ---------- Manager: choose a plan ---------- */

/** One pending request per restaurant: choosing again before the decision changes the plan. */
export async function requestPlan(restaurant, durationMonths, requestedBy) {
  const plan = await findPlan(durationMonths);
  const { restaurantId, name } = restaurant;
  const request = await SubscriptionRequest.findOneAndUpdate(
    { restaurantId, requestStatus: 'pending' },
    { $set: { requestedPlan: plan.name, durationMonths, price: plan.price, requestedBy, requestedAt: new Date() } },
    { upsert: true, returnDocument: 'after' },
  );
  await notify(
    {
      dedupeKey: `request:${request._id}`,
      audience: 'admin',
      restaurantId,
      notificationType: 'subscription_requested',
      title: 'Subscription Requested',
      message: `${name} selected the ${plan.name} plan (${durationMonths} months).`,
      details: [
        { label: 'Restaurant Name', value: name },
        { label: 'Restaurant ID', value: restaurantId },
        { label: 'Requested Plan', value: `${plan.name} · ${durationMonths} months` },
        { label: 'Required Action', value: 'Approve or reject' },
      ],
    },
    { refresh: true },
  );
  await logActivity(restaurantId, 'Subscription plan requested', `${plan.name} · ${durationMonths} months`, 'Pending');
  return request;
}

/* ---------- Super admin: approve, reject, renew, deactivate ---------- */

/**
 * Starts a subscription and enables the display. `expected` is the current record the admin was
 * looking at (or null): when it is no longer current, e.g. after a double click, nothing happens.
 * Time left on a running subscription is kept: the new period is added after it.
 */
async function activate(restaurant, expected, { durationMonths, payment = {}, by, request = null }) {
  const plan = await findPlan(durationMonths);
  const { restaurantId, name } = restaurant;
  const now = new Date();
  const CONFLICT = 'This subscription was just changed. Reload the page and try again.';

  if (expected) {
    const running = expected.status !== 'expired' && expected.endDate > now;
    const claimed = await Subscription.findOneAndUpdate(
      { _id: expected._id, isCurrent: true },
      { $set: { isCurrent: false, status: running ? 'replaced' : 'expired' } },
    );
    if (!claimed) throw new HttpError(409, CONFLICT);
  }

  const extendedFrom = expected && expected.status !== 'expired' && expected.endDate > now ? expected.endDate : null;
  let subscription;
  try {
    subscription = await Subscription.create({
      restaurantId,
      planName: plan.name,
      durationMonths,
      startDate: now,
      endDate: addMonths(extendedFrom || now, durationMonths),
      extendedFrom,
      paymentAmount: payment.paymentAmount ?? plan.price,
      paymentStatus: payment.paymentStatus || 'pending',
      activatedBy: by,
      request: request?._id || null,
    });
  } catch (err) {
    if (expected) await Subscription.updateOne({ _id: expected._id }, { $set: { isCurrent: true, status: expected.status } });
    if (err.code === 11000) throw new HttpError(409, CONFLICT);
    throw err;
  }

  restaurant.set({
    subscriptionStatus: 'active',
    subscriptionChangedAt: now,
    subscriptionEndsAt: subscription.endDate,
    planName: plan.name,
  });
  await restaurant.save();

  const renewed = !!expected;
  await resolveForAdmin(restaurantId, 'subscription_expired');
  await notify({
    dedupeKey: `activated:${subscription._id}`,
    audience: 'manager',
    restaurantId,
    notificationType: renewed ? 'subscription_renewed' : 'subscription_activated',
    title: renewed ? 'Subscription Renewed' : 'Subscription Activated',
    message: `Your ${plan.name} plan is active until ${longDate(subscription.endDate)}. Your customer display is on.`,
    details: [
      { label: 'Subscription Plan', value: `${plan.name} · ${durationMonths} months` },
      { label: 'Start Date', value: longDate(subscription.startDate) },
      { label: 'Expiry Date', value: longDate(subscription.endDate) },
      { label: 'Status', value: 'Active' },
    ],
  });
  await logActivity(
    restaurantId,
    renewed ? 'Subscription renewed' : 'Subscription activated',
    `${name} · ${plan.name} · until ${longDate(subscription.endDate)}`,
    'Applied',
  );
  await notifyDisplays(restaurantId);
  return subscription;
}

async function findRestaurant(restaurantId) {
  const restaurant = await Restaurant.findOne({ restaurantId }).populate('activeMenu');
  if (!restaurant) throw new HttpError(404, 'Restaurant not found');
  return restaurant;
}

/** Claims a pending request, so it can only be decided once. */
async function decide(id, requestStatus, by) {
  const now = new Date();
  const request = await SubscriptionRequest.findOneAndUpdate(
    { _id: id, requestStatus: 'pending' },
    { $set: { requestStatus, decidedAt: now, decidedBy: by, approvedAt: requestStatus === 'approved' ? now : null } },
    { returnDocument: 'after' },
  ).catch((err) => {
    if (err.name === 'CastError') return null;
    throw err;
  });
  if (!request) throw new HttpError(404, 'This request was not found or has already been decided.');
  return request;
}

export async function approveRequest(id, { payment, by }) {
  const request = await decide(id, 'approved', by);
  try {
    const restaurant = await findRestaurant(request.restaurantId);
    const expected = await currentSubscription(request.restaurantId);
    const subscription = await activate(restaurant, expected, { durationMonths: request.durationMonths, payment, by, request });
    await resolveForAdmin(request.restaurantId, 'subscription_requested');
    return { restaurant, subscription };
  } catch (err) {
    // Put the request back, unless the subscription was already created from it.
    if (!(await Subscription.exists({ request: request._id }))) {
      await SubscriptionRequest.updateOne(
        { _id: request._id },
        { $set: { requestStatus: 'pending', approvedAt: null, decidedAt: null, decidedBy: null } },
      ).catch(() => {});
    }
    throw err;
  }
}

export async function rejectRequest(id, { by }) {
  const request = await decide(id, 'rejected', by);
  await resolveForAdmin(request.restaurantId, 'subscription_requested');
  await notify({
    dedupeKey: `rejected:${request._id}`,
    audience: 'manager',
    restaurantId: request.restaurantId,
    notificationType: 'subscription_rejected',
    title: 'Plan Request Declined',
    message: `Your request for the ${request.requestedPlan} plan was not approved. Contact the administrator or choose another plan.`,
  });
  await logActivity(request.restaurantId, 'Subscription request rejected', request.requestedPlan, 'Applied');
  return request;
}

/** :id is a subscription ID, or a restaurant ID when that restaurant has no subscription record yet. */
async function resolveSubscription(id) {
  if (ID_PATTERN.test(String(id).toUpperCase())) {
    const restaurant = await findRestaurant(String(id).toUpperCase());
    if (await currentSubscription(restaurant.restaurantId)) {
      throw new HttpError(409, 'This restaurant already has a subscription. Reload the page and renew that one.');
    }
    return { restaurant, subscription: null };
  }
  const subscription = await Subscription.findById(id).catch(() => null);
  if (!subscription) throw new HttpError(404, 'Subscription not found');
  return { restaurant: await findRestaurant(subscription.restaurantId), subscription };
}

export async function renewSubscription(id, options) {
  const { restaurant, subscription } = await resolveSubscription(id);
  return { restaurant, subscription: await activate(restaurant, subscription, options) };
}

/** A new restaurant created together with its first plan. */
export const activateFirstPlan = (restaurant, options) => activate(restaurant, null, options);

export async function deactivateSubscription(id) {
  const { restaurant, subscription } = await resolveSubscription(id);
  if (subscription && !subscription.isCurrent) throw new HttpError(409, 'This is not the current subscription.');
  await setSubscription(restaurant, 'paused');
  return { restaurant, subscription: await currentSubscription(restaurant.restaurantId) };
}

export async function recordPayment(id, payment) {
  const subscription = await Subscription.findById(id).catch(() => null);
  if (!subscription) throw new HttpError(404, 'Subscription not found');
  subscription.set(payment);
  await subscription.save();
  await logActivity(
    subscription.restaurantId,
    'Payment recorded',
    `${subscription.planName} · ${subscription.paymentAmount ?? 'no amount'} · ${subscription.paymentStatus}`,
  );
  return subscription;
}

/** Deactivate (pause) or reactivate within the paid period. The expiry date does not move. */
export async function setSubscription(restaurant, status) {
  const now = effectiveSubscriptionStatus(restaurant);
  if (now === status) return restaurant;
  if (now === 'expired') throw new HttpError(409, 'This subscription has expired. Renew it to restore the display.');
  if (now === 'none') throw new HttpError(409, 'This restaurant has no subscription yet. Activate a plan first.');
  restaurant.subscriptionStatus = status;
  restaurant.subscriptionChangedAt = new Date();
  await restaurant.save();
  await Subscription.updateOne({ restaurantId: restaurant.restaurantId, isCurrent: true }, { $set: { status } });
  await logActivity(
    restaurant.restaurantId,
    status === 'active' ? 'Subscription activated' : 'Subscription deactivated',
    status === 'active' ? 'Display access restored' : 'Display access paused',
    'Applied',
  );
  await notifyDisplays(restaurant.restaurantId);
  return restaurant;
}
