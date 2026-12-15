import { Menu } from '../models/menu.model.js';
import { HttpError } from '../utils/httpError.js';
import { deleteImage, uploadImage } from './storage.service.js';
import { logActivity } from './activity.client.js';
import { notifyDisplays } from './display.client.js';

export function findDraft(restaurant) {
  return Menu.findOne({ restaurant: restaurant._id, status: 'draft' });
}

export function findHistory(restaurant, limit = 20) {
  return Menu.find({ restaurant: restaurant._id, status: { $ne: 'draft' } }).sort({ version: -1 }).limit(limit);
}

async function findMenu(restaurant, menuId) {
  const menu = await Menu.findOne({ _id: menuId, restaurant: restaurant._id }).catch(() => null);
  if (!menu) throw new HttpError(404, 'Menu version not found');
  return menu;
}

/** Stores the image in cloud storage as a draft. A restaurant has at most one draft: a new upload replaces it. */
export async function uploadDraft(restaurant, file) {
  const existing = await findDraft(restaurant);
  let version;
  if (existing) {
    version = existing.version;
    await deleteImage(existing.storageKey).catch(() => {});
    await existing.deleteOne();
  } else {
    const last = await Menu.findOne({ restaurant: restaurant._id }).sort({ version: -1 });
    version = (last?.version || 0) + 1;
  }

  const result = await uploadImage(file.buffer, { restaurantId: restaurant.restaurantId, version, mimeType: file.mimetype });
  const draft = await Menu.create({
    restaurant: restaurant._id,
    restaurantId: restaurant.restaurantId,
    version,
    status: 'draft',
    imageUrl: result.secure_url,
    storageKey: result.public_id,
    originalName: file.originalname,
    format: result.format,
    bytes: result.bytes,
    width: result.width,
    height: result.height,
  });
  await logActivity(restaurant.restaurantId, 'Menu image uploaded', `Version ${version} · ${file.originalname} · draft`);
  return draft;
}

/** Publishes a draft, or rolls back to an archived version, then pushes it to this restaurant's screens. */
export async function publishMenu(restaurant, menuId) {
  const menu = await findMenu(restaurant, menuId);
  if (menu.status === 'active') throw new HttpError(400, 'This version is already live.');

  const isFirst = !restaurant.activeMenu;
  const wasDraft = menu.status === 'draft';

  await Menu.updateMany({ restaurant: restaurant._id, status: 'active' }, { $set: { status: 'archived' } });
  menu.status = 'active';
  menu.publishedAt = new Date();
  await menu.save();

  restaurant.activeMenu = menu._id;
  restaurant.menuStatus = 'active';
  restaurant.menuVersion = Math.max(restaurant.menuVersion, menu.version);
  restaurant.lastMenuUpdate = menu.publishedAt;
  await restaurant.save();

  const event = !wasDraft ? 'Menu rolled back' : isFirst ? 'First menu published' : 'Replacement menu published';
  await logActivity(restaurant.restaurantId, event, `Version ${menu.version} · ${menu.originalName || 'menu'}`);

  const deliveredTo = await notifyDisplays(restaurant.restaurantId);
  if (deliveredTo) {
    await logActivity(restaurant.restaurantId, 'Display update pushed', `${deliveredTo} live display(s) notified`, 'Delivered');
  }
  await restaurant.populate('activeMenu');
  return { menu, deliveredTo };
}

export async function discardDraft(restaurant, menuId) {
  const menu = await findMenu(restaurant, menuId);
  if (menu.status !== 'draft') throw new HttpError(400, 'Only unpublished drafts can be discarded.');
  await deleteImage(menu.storageKey).catch(() => {});
  await menu.deleteOne();
  await logActivity(restaurant.restaurantId, 'Draft discarded', `Version ${menu.version}`, 'Applied');
}
