/**
 * Server-Sent Events hub.
 * Each display subscribes to its own restaurant channel, so an update for
 * REST001 is only ever pushed to REST001 screens. Displays also poll as a
 * fallback (e.g. when a proxy drops the stream or several app instances run).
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

export function publish(restaurantId, event, data) {
  const set = channels.get(restaurantId);
  if (!set) return 0;
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of set) res.write(payload);
  return set.size;
}

export function connectedCount(restaurantId) {
  return channels.get(restaurantId)?.size || 0;
}

export function totalConnections() {
  let n = 0;
  for (const set of channels.values()) n += set.size;
  return n;
}

// Keep-alive comments stop proxies from closing idle streams.
setInterval(() => {
  for (const set of channels.values()) for (const res of set) res.write(': ping\n\n');
}, 25000).unref();
