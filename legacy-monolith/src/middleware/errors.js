import multer from 'multer';

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

export function notFound(req, res) {
  res.status(404).json({ error: `Not found: ${req.method} ${req.originalUrl}` });
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (err instanceof multer.MulterError) {
    const msg = err.code === 'LIMIT_FILE_SIZE' ? 'Image is larger than 10 MB.' : err.message;
    return res.status(400).json({ error: msg });
  }
  // Cloudinary errors carry `http_code`; never leak odd codes like 499 to the browser.
  let status = err.status || 500;
  if (!err.status && err.http_code) status = err.http_code >= 400 && err.http_code < 499 ? 400 : 502;
  if (!err.status && err.type === 'entity.parse.failed') status = 400;
  if (status === 502 && !err.status) err.message = 'Cloud storage is temporarily unavailable. Please try again.';
  if (status >= 500) console.error('[error]', err);
  res.status(status).json({ error: status >= 500 && status !== 502 ? 'Internal server error' : err.message });
}
