import { env } from '../config/env.js';

export function notFound(req, res) {
  res.status(404).json({ error: `Not found: ${req.method} ${req.originalUrl}` });
}

/** Last middleware: one error format for every route, `{ error: "message" }`. */
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (err?.name === 'MulterError') {
    const msg = err.code === 'LIMIT_FILE_SIZE' ? 'Image is larger than 10 MB.' : err.message;
    return res.status(400).json({ error: msg });
  }
  // Cloudinary errors carry `http_code`; never leak odd codes like 499 to the browser.
  if (!err.status && err.http_code) {
    err.status = err.http_code >= 400 && err.http_code < 499 ? 400 : 502;
    if (err.status === 502) err.message = 'Cloud storage is temporarily unavailable. Please try again.';
  }
  let status = err.status || 500;
  if (!err.status && err.type === 'entity.parse.failed') status = 400;
  if (status >= 500) console.error(`[${env.serviceName}] error:`, err);
  const expose = status < 500 || status === 502 || status === 503;
  res.status(status).json({ error: expose ? err.message : 'Internal server error' });
}
