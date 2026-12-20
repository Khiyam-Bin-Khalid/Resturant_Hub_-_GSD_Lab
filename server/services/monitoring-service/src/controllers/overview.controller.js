import { env } from '../config/env.js';
import { callService } from '../utils/serviceClient.js';
import { getHealth } from '../services/health.service.js';

/** Optional data: the page still renders when one service is down. */
const soft = (promise, fallback) => promise.catch((err) => (console.warn(`[${env.serviceName}] ${err.message}`), fallback));

/** GET /api/overview   (API composition: restaurant-service + activity-service + health) */
export async function getOverview(req, res) {
  const empty = { restaurants: 0, activeSubscriptions: 0, expiredSubscriptions: 0, pendingRequests: 0, publishedMenus: 0, onlineDisplays: 0 };
  const [stats, recent] = await Promise.all([
    soft(callService('restaurant', '/internal/stats'), empty),
    soft(callService('activity', '/internal/activity?limit=6'), { activity: [] }),
  ]);
  res.json({ stats, recentActivity: recent.activity, health: getHealth().health, pollSeconds: env.pollSeconds });
}

export { soft };
