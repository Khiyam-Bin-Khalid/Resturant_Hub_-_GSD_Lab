/** Body of POST /internal/activity. */
export function validateActivity(req, res, next) {
  const { event, restaurantId = null, details = '', result = 'Success' } = req.body || {};
  if (!event || typeof event !== 'string') return res.status(400).json({ error: 'event is required' });
  req.activity = { event, restaurantId, details: String(details), result: String(result) };
  next();
}
