import { serializeNotification } from '../utils/serializers.js';
import { listNotifications, markAllRead, markRead } from '../services/notification.service.js';

/** GET /api/notifications   (the super admin's, or the manager's own restaurant's) */
export async function list(req, res) {
  const { items, unread } = await listNotifications(req.user);
  res.json({ notifications: items.map(serializeNotification), unread });
}

/** PUT /api/notifications/:id/read */
export async function read(req, res) {
  res.json({ notification: serializeNotification(await markRead(req.user, req.params.id)) });
}

/** PUT /api/notifications/read-all */
export async function readAll(req, res) {
  await markAllRead(req.user);
  res.json({ ok: true });
}
