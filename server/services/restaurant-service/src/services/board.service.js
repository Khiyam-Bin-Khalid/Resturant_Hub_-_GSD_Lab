import mongoose from 'mongoose';
import { MenuBoard } from '../models/menuBoard.model.js';
import { Restaurant } from '../models/restaurant.model.js';
import { HttpError } from '../utils/httpError.js';
import { logActivity } from './activity.client.js';
import { notifyDisplays } from './display.client.js';
import { deleteImage, uploadImage } from './storage.service.js';

const MAX_CATEGORIES = 30;
const MAX_ITEMS = 300;
const AFTER = { returnDocument: 'after', runValidators: true };

export const getBoard = (restaurantId) => MenuBoard.findOne({ restaurantId });

/** After every change: refresh the restaurant's summary fields, record it, push to its screens. */
async function changed(restaurant, board, event, details) {
  const count = board.items.length;
  const set = { lastMenuUpdate: new Date(), boardItemCount: count };
  // First items of a restaurant without a menu image: from now on it is a price-board restaurant.
  if (count && !restaurant.activeMenu && !restaurant.display?.mode) set['display.mode'] = 'board';
  await Restaurant.updateOne({ _id: restaurant._id }, { $set: set });
  await logActivity(restaurant.restaurantId, event, details);
  await notifyDisplays(restaurant.restaurantId);
  return board;
}

/** Photos no item uses any more. Best effort: a leftover file is harmless. */
const dropImages = (items) =>
  Promise.all(items.filter((i) => i.image?.storageKey).map((i) => deleteImage(i.image.storageKey).catch(() => {})));

const sameName = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

async function requireUniqueCategory(restaurantId, name, exceptId) {
  const board = await getBoard(restaurantId);
  if (board?.categories.some((c) => sameName(c.name, name) && String(c._id) !== String(exceptId))) {
    throw new HttpError(409, `A category named “${name}” already exists.`);
  }
  return board;
}

const findIn = (list, id, what) => {
  const found = list?.find((x) => String(x._id) === String(id));
  if (!found) throw new HttpError(404, `${what} not found`);
  return found;
};

export async function addCategory(restaurant, { name }) {
  const { restaurantId } = restaurant;
  const current = await requireUniqueCategory(restaurantId, name);
  if ((current?.categories.length || 0) >= MAX_CATEGORIES) throw new HttpError(400, `A menu can have up to ${MAX_CATEGORIES} categories.`);
  const board = await MenuBoard.findOneAndUpdate(
    { restaurantId },
    { $push: { categories: { name } }, $inc: { revision: 1 } },
    { ...AFTER, upsert: true },
  );
  return changed(restaurant, board, 'Menu category added', name);
}

export async function renameCategory(restaurant, id, { name }) {
  const current = await requireUniqueCategory(restaurant.restaurantId, name, id);
  const old = findIn(current?.categories, id, 'Category');
  const board = await MenuBoard.findOneAndUpdate(
    { restaurantId: restaurant.restaurantId, 'categories._id': old._id },
    { $set: { 'categories.$.name': name }, $inc: { revision: 1 } },
    AFTER,
  );
  if (!board) throw new HttpError(404, 'Category not found');
  return changed(restaurant, board, 'Menu category renamed', `${old.name} → ${name}`);
}

/** Removes the category together with its items. */
export async function deleteCategory(restaurant, id) {
  const current = await getBoard(restaurant.restaurantId);
  const old = findIn(current?.categories, id, 'Category');
  const board = await MenuBoard.findOneAndUpdate(
    { restaurantId: restaurant.restaurantId, 'categories._id': old._id },
    { $pull: { categories: { _id: old._id }, items: { categoryId: old._id } }, $inc: { revision: 1 } },
    AFTER,
  );
  if (!board) throw new HttpError(404, 'Category not found');
  const removed = current.items.filter((i) => String(i.categoryId) === String(id));
  await dropImages(removed);
  return changed(restaurant, board, 'Menu category deleted', `${old.name} · ${removed.length} item(s) removed`);
}

/** Answers with the new item's ID too, so its photo can be uploaded next. */
export async function addItem(restaurant, item) {
  const { restaurantId } = restaurant;
  const current = await getBoard(restaurantId);
  findIn(current?.categories, item.categoryId, 'Category');
  const _id = new mongoose.Types.ObjectId();
  const board = await MenuBoard.findOneAndUpdate(
    { restaurantId, 'categories._id': item.categoryId, [`items.${MAX_ITEMS - 1}`]: { $exists: false } },
    { $push: { items: { ...item, _id } }, $inc: { revision: 1 } },
    AFTER,
  );
  if (!board) throw new HttpError(400, `A menu can have up to ${MAX_ITEMS} items.`);
  await changed(restaurant, board, 'Menu item added', `${item.name} · ${item.price}`);
  return { board, itemId: String(_id) };
}

export async function updateItem(restaurant, id, fields) {
  const { restaurantId } = restaurant;
  const current = await getBoard(restaurantId);
  const old = findIn(current?.items, id, 'Menu item');
  if (fields.categoryId) findIn(current.categories, fields.categoryId, 'Category');
  // Positional update: two people editing different items never overwrite each other.
  const board = await MenuBoard.findOneAndUpdate(
    { restaurantId, 'items._id': old._id },
    { $set: Object.fromEntries(Object.entries(fields).map(([k, v]) => [`items.$.${k}`, v])), $inc: { revision: 1 } },
    AFTER,
  );
  if (!board) throw new HttpError(404, 'Menu item not found');
  const priceChanged = fields.price !== undefined && fields.price !== old.price;
  return changed(
    restaurant,
    board,
    priceChanged ? 'Menu price changed' : 'Menu item updated',
    priceChanged ? `${fields.name || old.name} · ${old.price} → ${fields.price}` : fields.name || old.name,
  );
}

export async function deleteItem(restaurant, id) {
  const current = await getBoard(restaurant.restaurantId);
  const old = findIn(current?.items, id, 'Menu item');
  const board = await MenuBoard.findOneAndUpdate(
    { restaurantId: restaurant.restaurantId },
    { $pull: { items: { _id: old._id } }, $inc: { revision: 1 } },
    AFTER,
  );
  await dropImages([old]);
  return changed(restaurant, board, 'Menu item deleted', old.name);
}

/** Saves the new photo first; the old file is deleted only once the item points to the new one. */
export async function setItemImage(restaurant, id, file) {
  const { restaurantId } = restaurant;
  const old = findIn((await getBoard(restaurantId))?.items, id, 'Menu item');
  const image = await uploadImage(file.buffer, { restaurantId, folder: 'items', name: String(old._id), mimeType: file.mimetype });
  const board = await MenuBoard.findOneAndUpdate(
    { restaurantId, 'items._id': old._id },
    { $set: { 'items.$.image': { url: image.secure_url, storageKey: image.public_id } }, $inc: { revision: 1 } },
    AFTER,
  );
  if (!board) {
    await deleteImage(image.public_id).catch(() => {});
    throw new HttpError(404, 'Menu item not found');
  }
  await dropImages([old]);
  return changed(restaurant, board, old.image?.storageKey ? 'Menu item photo replaced' : 'Menu item photo added', old.name);
}

export async function removeItemImage(restaurant, id) {
  const { restaurantId } = restaurant;
  const old = findIn((await getBoard(restaurantId))?.items, id, 'Menu item');
  const board = await MenuBoard.findOneAndUpdate(
    { restaurantId, 'items._id': old._id },
    { $unset: { 'items.$.image': 1 }, $inc: { revision: 1 } },
    AFTER,
  );
  if (!board) throw new HttpError(404, 'Menu item not found');
  await dropImages([old]);
  return changed(restaurant, board, 'Menu item photo removed', old.name);
}
