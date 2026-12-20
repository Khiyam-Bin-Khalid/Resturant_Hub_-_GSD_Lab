import { displaySettings, shownMenu } from './display.js';
import { effectiveSubscriptionStatus } from './subscription.js';

/** A screen counts as online when it checked in during the last 35 seconds. */
export const ONLINE_WINDOW_MS = 35_000;

export function serializeMenu(m) {
  if (!m) return null;
  return {
    id: String(m._id),
    restaurantId: m.restaurantId,
    version: m.version,
    status: m.status,
    imageUrl: m.imageUrl,
    storageKey: m.storageKey,
    originalName: m.originalName,
    format: m.format,
    bytes: m.bytes,
    width: m.width,
    height: m.height,
    uploadedAt: m.uploadedAt,
    publishedAt: m.publishedAt,
  };
}

export function serializeRestaurant(r) {
  const activeMenu = r.activeMenu && typeof r.activeMenu === 'object' && r.activeMenu.imageUrl ? r.activeMenu : null;
  return {
    id: String(r._id),
    restaurantId: r.restaurantId,
    name: r.name,
    displayPath: `/display/${r.restaurantId}`,
    nameLocked: !!r.nameLocked,
    subscriptionStatus: effectiveSubscriptionStatus(r),
    subscriptionChangedAt: r.subscriptionChangedAt,
    subscriptionEndsAt: r.subscriptionEndsAt || null,
    planName: r.planName || null,
    menuStatus: r.menuStatus,
    menuVersion: r.menuVersion,
    lastMenuUpdate: r.lastMenuUpdate,
    boardItemCount: r.boardItemCount || 0,
    shownMenu: shownMenu(r), // 'board' | 'image' | null
    display: displaySettings(r),
    background: r.backgroundImage ? { url: r.backgroundImage.url, originalName: r.backgroundImage.originalName } : null,
    displayLastSeen: r.displayLastSeen,
    displayOnline: !!r.displayLastSeen && Date.now() - new Date(r.displayLastSeen).getTime() < ONLINE_WINDOW_MS,
    activeMenu: serializeMenu(activeMenu),
    createdAt: r.createdAt,
  };
}

export function serializeBoard(board) {
  return {
    revision: board?.revision || 0,
    updatedAt: board?.updatedAt || null,
    categories: (board?.categories || []).map((c) => ({ id: String(c._id), name: c.name })),
    items: (board?.items || []).map((i) => ({
      id: String(i._id),
      categoryId: String(i.categoryId),
      name: i.name,
      description: i.description || '',
      price: i.price,
      available: i.available !== false,
      imageUrl: i.image?.url || null,
    })),
  };
}

export const serializePlan = (p) => ({ durationMonths: p.durationMonths, name: p.name, price: p.price });

export function serializeSubscription(s) {
  if (!s) return null;
  const lapsed = ['active', 'paused'].includes(s.status) && new Date(s.endDate) <= new Date();
  return {
    id: String(s._id),
    restaurantId: s.restaurantId,
    planName: s.planName,
    durationMonths: s.durationMonths,
    startDate: s.startDate,
    endDate: s.endDate,
    extendedFrom: s.extendedFrom,
    status: lapsed ? 'expired' : s.status,
    isCurrent: s.isCurrent,
    paymentAmount: s.paymentAmount,
    paymentStatus: s.paymentStatus,
    createdAt: s.createdAt,
    updatedAt: s.updatedAt,
  };
}

export function serializeRequest(q) {
  if (!q) return null;
  return {
    id: String(q._id),
    restaurantId: q.restaurantId,
    requestedPlan: q.requestedPlan,
    durationMonths: q.durationMonths,
    price: q.price,
    requestStatus: q.requestStatus,
    requestedBy: q.requestedBy,
    requestedAt: q.requestedAt,
    approvedAt: q.approvedAt,
  };
}

export const serializeNotification = (n) => ({
  id: String(n._id),
  restaurantId: n.restaurantId,
  notificationType: n.notificationType,
  title: n.title,
  message: n.message,
  details: n.details,
  isRead: n.isRead,
  createdAt: n.createdAt,
});
