const ADMIN = ['super_admin'];
const STAFF = ['super_admin', 'restaurant_manager'];

/**
 * Routing table: public path prefix → owning service. Routes with `roles` need a valid session
 * of that role at the gateway (and the service checks it again). /internal/* is never listed,
 * so service-to-service endpoints stay private.
 */
export const ROUTES = [
  { prefix: '/api/auth', service: 'auth' },
  { prefix: '/api/users', service: 'auth', roles: ADMIN },
  { prefix: '/api/restaurants', service: 'restaurant', roles: STAFF },
  { prefix: '/api/menu', service: 'restaurant', roles: STAFF },
  { prefix: '/api/upload', service: 'restaurant', roles: STAFF },
  { prefix: '/api/subscriptions', service: 'restaurant', roles: STAFF },
  { prefix: '/api/notifications', service: 'restaurant', roles: STAFF },
  { prefix: '/api/display', service: 'display' }, // public screens, SSE streams pass through
  { prefix: '/api/activity', service: 'activity', roles: ADMIN },
  { prefix: '/api/overview', service: 'monitoring', roles: ADMIN },
  { prefix: '/api/monitoring', service: 'monitoring', roles: ADMIN },
  { prefix: '/api/cloud', service: 'monitoring', roles: ADMIN },
];
