import { normaliseRestaurantId } from '../utils/restaurantId.js';
import { getDisplayState, heartbeat } from '../services/displayState.service.js';
import { send, subscribe } from '../services/sse.service.js';
import { logActivity } from '../services/activity.client.js';

/** GET /api/display/:rid?known=<version>   (polling) */
export async function getDisplay(req, res) {
  const rid = normaliseRestaurantId(req.params.rid);
  const state = await getDisplayState(rid);
  res.set('Cache-Control', 'no-store');
  if (state.state !== 'not_found') {
    heartbeat(rid);
    const known = Number(req.query.known);
    if (state.menu && Number.isFinite(known) && known > 0 && known < state.menu.version) {
      logActivity(rid, 'Display update check', 'Newer version detected', 'Delivered');
    }
  }
  res.status(state.state === 'not_found' ? 404 : 200).json(state);
}

/** GET /api/display/:rid/stream   (Server-Sent Events: pushed the moment a menu is published) */
export async function streamDisplay(req, res) {
  const rid = normaliseRestaurantId(req.params.rid);
  try {
    send(res, 'update', await getDisplayState(rid));
  } catch {
    /* initial state is best-effort; polling covers it */
  }
  const unsubscribe = subscribe(rid, res);
  heartbeat(rid);
  const beat = setInterval(() => heartbeat(rid), 15_000);
  req.on('close', () => {
    clearInterval(beat);
    unsubscribe();
  });
}
