/** POST /login body: normalises and checks email + password before the controller runs. */
export function validateLogin(req, res, next) {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  if (!email || !password) return res.status(400).json({ error: 'Email and password are required.' });
  req.credentials = { email, password, remember: Boolean(req.body?.remember) };
  next();
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Checks the manager fields that are present; `required` fields must be. Keeps only known fields. */
function managerFields(body, required) {
  const out = {};
  const has = (k) => body?.[k] !== undefined || required.includes(k);
  if (has('name')) {
    out.name = String(body?.name || '').trim();
    if (!out.name || out.name.length > 120) return { error: 'Name is required (120 characters or fewer).' };
  }
  if (has('email')) {
    out.email = String(body?.email || '').trim().toLowerCase();
    if (!EMAIL.test(out.email) || out.email.length > 200) return { error: 'Enter a valid email address.' };
  }
  if (has('password')) {
    out.password = String(body?.password || '');
    // bcrypt only reads the first 72 bytes
    if (out.password.length < 8 || Buffer.byteLength(out.password) > 72) return { error: 'Password must be 8 to 72 characters.' };
  }
  if (has('restaurantId')) {
    out.restaurantId = String(body?.restaurantId || '').toUpperCase();
    if (!/^REST\d{3,}$/.test(out.restaurantId)) return { error: 'Choose the restaurant this manager belongs to.' };
  }
  return { out };
}

/** Body { name, email, password, restaurantId } */
export function validateNewManager(req, res, next) {
  const { error, out } = managerFields(req.body, ['name', 'email', 'password', 'restaurantId']);
  if (error) return res.status(400).json({ error });
  req.manager = out;
  next();
}

/** Body { name?, password?, active? }: email and restaurant can't be changed. */
export function validateManagerUpdate(req, res, next) {
  const { name, password, active } = req.body || {};
  const { error, out } = managerFields({ name, password }, []);
  if (error) return res.status(400).json({ error });
  if (active !== undefined) {
    if (typeof active !== 'boolean') return res.status(400).json({ error: 'active must be true or false.' });
    out.active = active;
  }
  if (!Object.keys(out).length) return res.status(400).json({ error: 'Nothing to update.' });
  req.manager = out;
  next();
}
