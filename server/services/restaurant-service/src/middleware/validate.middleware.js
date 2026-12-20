const MAX_AMOUNT = 100_000_000;
const DURATIONS = [3, 6, 9, 12];

const fail = (res, error) => res.status(400).json({ error });
const text = (v) => String(v ?? '').trim();

/** 450, "450" or "450.50" → number; anything else → null. */
function amount(v) {
  if (typeof v === 'string') v = v.trim() === '' ? NaN : Number(v);
  if (typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v > MAX_AMOUNT) return null;
  return Math.round(v * 100) / 100;
}

const nameError = (name) =>
  !name ? 'Restaurant name is required.' : name.length > 120 ? 'Restaurant name must be 120 characters or fewer.' : null;

/** Body { name, durationMonths?, paymentAmount?, paymentStatus? } to add a restaurant. */
export function validateNewRestaurant(req, res, next) {
  const name = text(req.body?.name);
  if (nameError(name)) return fail(res, nameError(name));
  req.body.name = name;
  if (req.body.durationMonths == null) return next();
  validateActivation(req, res, next);
}

/** Body { name?, nameLocked?, display?: { mode, overlay, showDescriptions, soldOut } } */
export function validateProfile(req, res, next) {
  const { name, nameLocked, display } = req.body || {};
  const out = {};
  if (name !== undefined) {
    out.name = text(name);
    if (nameError(out.name)) return fail(res, nameError(out.name));
  }
  if (nameLocked !== undefined) {
    if (typeof nameLocked !== 'boolean') return fail(res, 'nameLocked must be true or false.');
    out.nameLocked = nameLocked;
  }
  if (display !== undefined) {
    const d = display || {};
    out.display = {};
    if (d.mode !== undefined) {
      if (!['board', 'image'].includes(d.mode)) return fail(res, 'Display mode must be "board" or "image".');
      out.display.mode = d.mode;
    }
    if (d.overlay !== undefined) {
      if (!Number.isInteger(d.overlay) || d.overlay < 0 || d.overlay > 90) return fail(res, 'Background darkness must be 0 to 90.');
      out.display.overlay = d.overlay;
    }
    if (d.showDescriptions !== undefined) {
      if (typeof d.showDescriptions !== 'boolean') return fail(res, 'showDescriptions must be true or false.');
      out.display.showDescriptions = d.showDescriptions;
    }
    if (d.soldOut !== undefined) {
      if (!['label', 'hide'].includes(d.soldOut)) return fail(res, 'soldOut must be "label" or "hide".');
      out.display.soldOut = d.soldOut;
    }
  }
  if (!Object.keys(out).length) return fail(res, 'Nothing to update.');
  req.profile = out;
  next();
}

/** Body { status: "active" | "paused" } for PATCH /:rid/subscription. */
export function validateSubscriptionStatus(req, res, next) {
  if (!['active', 'paused'].includes(req.body?.status)) return fail(res, 'Status must be "active" or "paused".');
  next();
}

/** Body { name } for menu categories. */
export function validateCategory(req, res, next) {
  const name = text(req.body?.name);
  if (!name || name.length > 60) return fail(res, 'Category name is required (60 characters or fewer).');
  req.category = { name };
  next();
}

/** Menu item fields. `partial`: only the fields sent are checked and changed. */
const item = (partial) => (req, res, next) => {
  const body = req.body || {};
  const has = (k) => !partial || body[k] !== undefined;
  const out = {};
  if (has('name')) {
    out.name = text(body.name);
    if (!out.name || out.name.length > 80) return fail(res, 'Item name is required (80 characters or fewer).');
  }
  if (has('price')) {
    out.price = amount(body.price);
    if (out.price === null) return fail(res, 'Enter a valid price (0 or more).');
  }
  if (has('categoryId')) {
    out.categoryId = text(body.categoryId);
    if (!/^[a-f\d]{24}$/i.test(out.categoryId)) return fail(res, 'Choose a category.');
  }
  if (body.description !== undefined) {
    out.description = text(body.description);
    if (out.description.length > 240) return fail(res, 'Description must be 240 characters or fewer.');
  }
  if (body.available !== undefined) {
    if (typeof body.available !== 'boolean') return fail(res, 'available must be true or false.');
    out.available = body.available;
  }
  if (!Object.keys(out).length) return fail(res, 'Nothing to update.');
  req.item = out;
  next();
};
export const validateNewItem = item(false);
export const validateItemUpdate = item(true);

/** Body { durationMonths }: one of the four plans. */
export function validateDuration(req, res, next) {
  const months = Number(req.body?.durationMonths);
  if (!DURATIONS.includes(months)) return fail(res, 'Choose a 3, 6, 9 or 12 month plan.');
  req.durationMonths = months;
  next();
}

/** Optional manual payment record: { paymentAmount?, paymentStatus? } */
export function validatePayment(req, res, next) {
  const { paymentAmount, paymentStatus } = req.body || {};
  req.payment = {};
  if (paymentAmount !== undefined && paymentAmount !== null && paymentAmount !== '') {
    req.payment.paymentAmount = amount(paymentAmount);
    if (req.payment.paymentAmount === null) return fail(res, 'Enter a valid payment amount.');
  }
  if (paymentStatus !== undefined) {
    if (!['pending', 'recorded', 'waived'].includes(paymentStatus)) return fail(res, 'Payment status must be pending, recorded or waived.');
    req.payment.paymentStatus = paymentStatus;
  }
  next();
}

export function validateActivation(req, res, next) {
  validateDuration(req, res, () => validatePayment(req, res, next));
}

/** Body { name?, price }: price null means "not configured". */
export function validatePlan(req, res, next) {
  const { name, price } = req.body || {};
  const out = {};
  if (name !== undefined) {
    out.name = text(name);
    if (!out.name || out.name.length > 40) return fail(res, 'Plan name is required (40 characters or fewer).');
  }
  if (price !== undefined) {
    out.price = price === null ? null : amount(price);
    if (price !== null && out.price === null) return fail(res, 'Enter a valid price (0 or more).');
  }
  if (!Object.keys(out).length) return fail(res, 'Nothing to update.');
  req.plan = out;
  next();
}
