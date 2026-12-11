import { env } from '../config/env.js';
import { HttpError } from './httpError.js';

/**
 * Service-to-service call (REST + JSON) to another microservice's /internal API.
 * Network failures and timeouts become a 503 naming the unavailable service.
 */
export async function callService(service, path, { method = 'GET', body, timeout = 5000 } = {}) {
  let res;
  try {
    res = await fetch(env.services[service] + path, {
      method,
      headers: { 'x-internal-token': env.internalToken, ...(body ? { 'content-type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(timeout),
    });
  } catch {
    throw new HttpError(503, `The ${service} service is unavailable. Please try again shortly.`);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new HttpError(res.status, data.error || `${service} service error (${res.status})`);
  return data;
}
