/** POST /login body: normalises and checks email + password before the controller runs. */
export function validateLogin(req, res, next) {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  if (!email || !password) return res.status(400).json({ error: 'Email and password are required.' });
  req.credentials = { email, password, remember: Boolean(req.body?.remember) };
  next();
}
