/** Body { name } for create / rename. */
export function validateRestaurantName(req, res, next) {
  const name = String(req.body?.name || '').trim();
  if (!name) return res.status(400).json({ error: 'Restaurant name is required.' });
  if (name.length > 120) return res.status(400).json({ error: 'Restaurant name must be 120 characters or fewer.' });
  req.body.name = name;
  next();
}

/** Body { status: "active" | "paused" } for PATCH /:rid/subscription. */
export function validateSubscriptionStatus(req, res, next) {
  if (!['active', 'paused'].includes(req.body?.status)) {
    return res.status(400).json({ error: 'Status must be "active" or "paused".' });
  }
  next();
}
