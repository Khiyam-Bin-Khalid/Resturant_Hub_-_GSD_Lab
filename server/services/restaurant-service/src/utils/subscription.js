/**
 * The status that counts. The expiry date always wins over the stored status, so an expired
 * restaurant is blocked even when the scheduled job has not run yet.
 */
export function effectiveSubscriptionStatus(r, now = Date.now()) {
  const lapsed = r.subscriptionEndsAt && new Date(r.subscriptionEndsAt).getTime() <= now;
  if (lapsed && ['active', 'paused'].includes(r.subscriptionStatus)) return 'expired';
  return r.subscriptionStatus;
}

/** The same rule as a MongoDB filter. */
export function subscriptionFilter(status, now = new Date()) {
  if (status === 'expired') {
    return { $or: [{ subscriptionStatus: 'expired' }, { subscriptionStatus: { $in: ['active', 'paused'] }, subscriptionEndsAt: { $ne: null, $lte: now } }] };
  }
  if (status === 'none') return { subscriptionStatus: 'none' };
  return { subscriptionStatus: status, $or: [{ subscriptionEndsAt: null }, { subscriptionEndsAt: { $gt: now } }] };
}
