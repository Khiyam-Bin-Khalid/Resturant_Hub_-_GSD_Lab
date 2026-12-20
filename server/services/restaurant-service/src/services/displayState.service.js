import { env } from '../config/env.js';
import { MenuBoard } from '../models/menuBoard.model.js';
import { Restaurant } from '../models/restaurant.model.js';
import { displaySettings, shownMenu } from '../utils/display.js';
import { effectiveSubscriptionStatus } from '../utils/subscription.js';
import { expireLapsed } from './expiry.service.js';

const BLOCKED = { paused: 'paused', expired: 'expired', none: 'inactive' };

/** The dynamic menu as guests see it: only categories that have something to show. */
function publicBoard(board, { soldOut, showDescriptions }) {
  const items = board.items.filter((i) => soldOut === 'label' || i.available !== false);
  return {
    revision: board.revision,
    categories: board.categories
      .map((c) => ({
        id: String(c._id),
        name: c.name,
        items: items
          .filter((i) => String(i.categoryId) === String(c._id))
          .map((i) => ({
            id: String(i._id),
            name: i.name,
            ...(showDescriptions && i.description ? { description: i.description } : {}),
            price: i.price,
            available: i.available !== false,
            ...(i.image?.url ? { imageUrl: i.image.url } : {}),
          })),
      }))
      .filter((c) => c.items.length),
  };
}

/**
 * The public, read-only view a customer display receives.
 * state: 'ready' | 'no_menu' | 'paused' | 'expired' | 'inactive' | 'not_found'
 * The subscription and its expiry date are checked on every call; a blocked restaurant's menu
 * never leaves the server.
 */
export async function buildDisplayState(restaurantId) {
  const asOf = Date.now(); // lets screens ignore an older state that arrives late
  const r = await Restaurant.findOne({ restaurantId }).populate('activeMenu').lean();
  if (!r) return { state: 'not_found', restaurantId, pollSeconds: env.pollSeconds, asOf };

  const base = {
    restaurantId: r.restaurantId,
    name: r.name,
    pollSeconds: env.pollSeconds,
    lastMenuUpdate: r.lastMenuUpdate,
    asOf,
    menu: null,
    board: null,
  };

  const status = effectiveSubscriptionStatus(r);
  if (status !== 'active') {
    // Found before the scheduled job did: record it now (notifications, status).
    if (status !== r.subscriptionStatus) expireLapsed(restaurantId).catch(() => {});
    return { ...base, state: BLOCKED[status] || 'paused' };
  }

  // Cached copies (display-service, the browser's offline copy) must stop at this moment too.
  base.validUntil = r.subscriptionEndsAt || null;

  const shown = shownMenu(r);
  if (shown === 'image') {
    const m = r.activeMenu;
    return {
      ...base,
      state: 'ready',
      menu: { version: m.version, imageUrl: m.imageUrl, width: m.width, height: m.height, publishedAt: m.publishedAt },
    };
  }
  if (shown === 'board') {
    const settings = displaySettings(r);
    const doc = await MenuBoard.findOne({ restaurantId }).lean();
    const board = doc && publicBoard(doc, settings);
    if (board?.categories.length) {
      return { ...base, state: 'ready', board: { ...board, backgroundUrl: r.backgroundImage?.url || null, overlay: settings.overlay } };
    }
  }
  return { ...base, state: 'no_menu' };
}

/** A screen checked in (display-service throttles; at most one write per 10 s here too). */
export function recordHeartbeat(restaurantId) {
  return Restaurant.updateOne(
    {
      restaurantId,
      $or: [{ displayLastSeen: null }, { displayLastSeen: { $lt: new Date(Date.now() - 10_000) } }],
    },
    { $set: { displayLastSeen: new Date() } },
  );
}
