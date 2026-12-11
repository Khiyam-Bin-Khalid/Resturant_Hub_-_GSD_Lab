/** The Restaurant HUB microservices, shown on the Monitoring and Cloud resources pages. */
export const MICROSERVICES = [
  { key: 'gateway', name: 'api-gateway', port: 8000, role: 'Single entry point · routing · session check' },
  { key: 'auth', name: 'auth-service', port: 8001, role: 'Administrator sign-in and sessions', db: 'auth', collections: ['admins'] },
  {
    key: 'restaurant',
    name: 'restaurant-service',
    port: 8002,
    role: 'Restaurants, subscriptions, menu versions, Cloudinary',
    db: 'restaurants',
    collections: ['restaurants', 'menus', 'counters'],
  },
  { key: 'display', name: 'display-service', port: 8003, role: 'Public display API and live push (SSE)' },
  { key: 'activity', name: 'activity-service', port: 8004, role: 'Activity and audit log', db: 'activity', collections: ['activities'] },
  { key: 'monitoring', name: 'monitoring-service', port: 8005, role: 'Health checks, metrics, dashboards' },
];
