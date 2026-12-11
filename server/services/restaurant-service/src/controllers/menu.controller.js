import { serializeMenu, serializeRestaurant } from '../utils/serializers.js';
import { discardDraft, publishMenu, uploadDraft } from '../services/menu.service.js';

/** POST /api/restaurants/:rid/menus  (multipart "image") → draft */
export async function upload(req, res) {
  const draft = await uploadDraft(req.restaurant, req.file);
  res.status(201).json({ draft: serializeMenu(draft) });
}

/** POST /api/restaurants/:rid/menus/:menuId/publish  (publish a draft or roll back) */
export async function publish(req, res) {
  const { menu, deliveredTo } = await publishMenu(req.restaurant, req.params.menuId);
  res.json({ restaurant: serializeRestaurant(req.restaurant), menu: serializeMenu(menu), deliveredTo });
}

/** DELETE /api/restaurants/:rid/menus/:menuId  (discard a draft) */
export async function discard(req, res) {
  await discardDraft(req.restaurant, req.params.menuId);
  res.json({ ok: true });
}
