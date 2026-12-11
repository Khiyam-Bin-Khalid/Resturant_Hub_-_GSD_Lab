/** Prepares the response as a Server-Sent Events stream. */
export function sseHeaders(req, res, next) {
  res.set({
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no', // tell Nginx not to buffer this response
  });
  res.flushHeaders();
  res.write('retry: 5000\n\n');
  next();
}
