/**
 * Routing table: public path prefix → owning service. `admin: true` routes need a valid
 * session at the gateway (and the service checks it again). /internal/* is never listed,
 * so service-to-service endpoints stay private.
 */
export const ROUTES = [
  { prefix: '/api/auth', service: 'auth', admin: false },
  { prefix: '/api/restaurants', service: 'restaurant', admin: true },
  { prefix: '/api/display', service: 'display', admin: false }, // public screens, SSE streams pass through
  { prefix: '/api/activity', service: 'activity', admin: true },
  { prefix: '/api/overview', service: 'monitoring', admin: true },
  { prefix: '/api/monitoring', service: 'monitoring', admin: true },
  { prefix: '/api/cloud', service: 'monitoring', admin: true },
];
