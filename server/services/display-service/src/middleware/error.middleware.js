import { env } from '../config/env.js';

export function notFound(req, res) {
  res.status(404).json({ error: `Not found: ${req.method} ${req.originalUrl}` });
}

/** Last middleware: one error format for every route, `{ error: "message" }`. */
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  let status = err.status || 500;
  if (!err.status && err.type === 'entity.parse.failed') status = 400;
  if (status >= 500) console.error(`[${env.serviceName}] error:`, err);
  const expose = status < 500 || status === 502 || status === 503;
  res.status(status).json({ error: expose ? err.message : 'Internal server error' });
}
