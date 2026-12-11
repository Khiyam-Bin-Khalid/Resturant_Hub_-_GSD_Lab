import { env } from '../config/env.js';

/**
 * Server-Sent Events hub: one channel per restaurant, so an update for REST001
 * is only ever pushed to REST001 screens.
 */
const channels = new Map(); // restaurantId -> Set<res>

export function subscribe(restaurantId, res) {
  if (!channels.has(restaurantId)) channels.set(restaurantId, new Set());
  channels.get(restaurantId).add(res);
  return () => {
    const set = channels.get(restaurantId);
    if (!set) return;
    set.delete(res);
    if (!set.size) channels.delete(restaurantId);
  };
}

export const send = (res, event, data) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);

/** Returns the number of screens that received the event. */
export function publish(restaurantId, event, data) {
  const set = channels.get(restaurantId);
  if (!set) return 0;
  for (const res of set) send(res, event, data);
  return set.size;
}

export const connectionCount = (restaurantId) => channels.get(restaurantId)?.size || 0;
export const totalConnections = () => [...channels.values()].reduce((n, s) => n + s.size, 0);
export const connectionsByRestaurant = () => Object.fromEntries([...channels].map(([rid, s]) => [rid, s.size]));

/** Ends every stream so screens reconnect immediately (used on shutdown). */
export function closeAll() {
  for (const set of channels.values()) for (const res of set) res.end();
}

// Keep-alive comments stop proxies from closing idle streams.
setInterval(() => {
  for (const set of channels.values()) for (const res of set) res.write(': ping\n\n');
}, env.keepAliveMs).unref();
