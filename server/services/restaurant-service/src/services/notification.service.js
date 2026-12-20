import { Notification } from '../models/notification.model.js';
import { HttpError } from '../utils/httpError.js';

/**
 * Creates a notification once per dedupeKey: repeating the same event changes nothing.
 * `refresh` rewrites the existing one and marks it unread (a manager changed a pending request).
 */
export async function notify({ dedupeKey, ...fields }, { refresh = false } = {}) {
  const update = refresh ? { $set: { ...fields, isRead: false } } : { $setOnInsert: fields };
  try {
    await Notification.updateOne({ dedupeKey }, update, { upsert: true });
  } catch (err) {
    if (err.code !== 11000) throw err; // another process just created the same one
  }
}

const inbox = (user) => (user.role === 'super_admin' ? { audience: 'admin' } : { audience: 'manager', restaurantId: user.restaurantId });

export async function listNotifications(user, limit = 50) {
  const [items, unread] = await Promise.all([
    Notification.find(inbox(user)).sort({ createdAt: -1 }).limit(limit),
    Notification.countDocuments({ ...inbox(user), isRead: false }),
  ]);
  return { items, unread };
}

export async function markRead(user, id) {
  const n = await Notification.findOneAndUpdate({ ...inbox(user), _id: id }, { $set: { isRead: true } }, { returnDocument: 'after' }).catch(
    () => null,
  );
  if (!n) throw new HttpError(404, 'Notification not found');
  return n;
}

export const markAllRead = (user) => Notification.updateMany({ ...inbox(user), isRead: false }, { $set: { isRead: true } });

/** The admin has dealt with it (approved, rejected, renewed). */
export const resolveForAdmin = (restaurantId, notificationType) =>
  Notification.updateMany({ audience: 'admin', restaurantId, notificationType, isRead: false }, { $set: { isRead: true } });
