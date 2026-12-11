import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { Restaurant, logActivity } from '../models/index.js';
import { asyncHandler } from '../middleware/errors.js';
import { buildDisplayState } from '../services/display.js';
import { subscribe } from '../services/realtime.js';

/**
 * Public endpoints used by customer-facing screens at /display/RESTxxx.
 * They expose only what a screen needs: name, state and the live menu image.
 */
const router = Router();

router.use(
  rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: 'draft-7', legacyHeaders: false }),
);

const normalise = (id) => String(id || '').toUpperCase().slice(0, 20);

async function heartbeat(restaurantId) {
  // Throttled write: at most once every 10 s per restaurant.
  await Restaurant.updateOne(
    {
      restaurantId,
      $or: [{ displayLastSeen: null }, { displayLastSeen: { $lt: new Date(Date.now() - 10_000) } }],
    },
    { $set: { displayLastSeen: new Date() } },
  );
}

/** Polling endpoint. `?known=<version>` lets us log when a screen picks up a newer menu. */
router.get(
  '/:rid',
  asyncHandler(async (req, res) => {
    const rid = normalise(req.params.rid);
    const state = await buildDisplayState(rid);
    res.set('Cache-Control', 'no-store');
    if (state.state !== 'not_found') {
      heartbeat(rid).catch(() => {});
      const known = Number(req.query.known);
      if (state.menu && Number.isFinite(known) && known > 0 && known < state.menu.version) {
        logActivity(rid, 'Display update check', 'Newer version detected', 'Delivered');
      }
    }
    res.status(state.state === 'not_found' ? 404 : 200).json(state);
  }),
);

/** Server-Sent Events stream: pushes the new state the moment a menu is published. */
router.get('/:rid/stream', async (req, res) => {
  const rid = normalise(req.params.rid);
  res.set({
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no', // tell Nginx not to buffer this response
  });
  res.flushHeaders();
  res.write('retry: 5000\n\n');

  try {
    const state = await buildDisplayState(rid);
    res.write(`event: update\ndata: ${JSON.stringify(state)}\n\n`);
  } catch {
    /* initial state is best-effort; polling covers it */
  }

  const unsubscribe = subscribe(rid, res);
  heartbeat(rid).catch(() => {});
  const beat = setInterval(() => heartbeat(rid).catch(() => {}), 15_000);
  req.on('close', () => {
    clearInterval(beat);
    unsubscribe();
  });
});

export default router;
