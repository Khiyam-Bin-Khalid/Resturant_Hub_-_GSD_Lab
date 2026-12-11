import { createProxyMiddleware } from 'http-proxy-middleware';
import { env } from '../config/env.js';

/**
 * Forwards a mounted path prefix to a service. Request bodies are not parsed here, so
 * menu uploads stream straight through; SSE responses are passed through unbuffered.
 */
export function proxyTo(service, prefix) {
  return createProxyMiddleware({
    target: env.services[service] + prefix, // Express strips the mount path; put it back
    xfwd: true, // X-Forwarded-For / -Proto, so services see the real client IP and HTTPS
    proxyTimeout: 300_000, // menu uploads can wait on cloud storage
    on: {
      error: (err, req, res) => {
        console.warn(`[${env.serviceName}] ${service} unavailable for ${req.method} ${req.originalUrl}: ${err.code || err.message}`);
        if (res && typeof res.writeHead === 'function' && !res.headersSent) {
          res.writeHead(503, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: `The ${service} service is unavailable. Please try again shortly.` }));
        } else {
          res?.destroy?.();
        }
      },
    },
  });
}
