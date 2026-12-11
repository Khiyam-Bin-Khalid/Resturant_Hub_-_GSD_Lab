import { findActivity, recordActivity } from '../services/activity.service.js';

/** GET /api/activity?restaurantId=&limit=   (administrators) */
export async function listActivity(req, res) {
  res.json({ activity: await findActivity(req.query) });
}

/** POST /internal/activity   (other services record events) */
export async function createActivity(req, res) {
  const item = await recordActivity(req.activity);
  res.status(201).json({ id: String(item._id) });
}
