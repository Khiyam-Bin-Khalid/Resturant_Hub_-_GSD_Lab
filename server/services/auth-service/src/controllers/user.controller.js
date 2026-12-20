import { createManager, deleteManager, deleteManagersOf, findUser, listManagers, updateManager } from '../services/user.service.js';
import { serializeManager } from '../utils/serializers.js';

/** GET /api/users?restaurantId= */
export async function list(req, res) {
  res.json({ users: (await listManagers(req.query)).map(serializeManager) });
}

/** POST /api/users  { name, email, password, restaurantId } */
export async function create(req, res) {
  res.status(201).json({ user: serializeManager(await createManager(req.manager)) });
}

/** PATCH /api/users/:id  { name?, password?, active? } */
export async function update(req, res) {
  res.json({ user: serializeManager(await updateManager(req.params.id, req.manager)) });
}

/** DELETE /api/users/:id */
export async function remove(req, res) {
  await deleteManager(req.params.id);
  res.json({ ok: true });
}

/** GET /internal/users/:id   (restaurant-service checks a manager's session on every request) */
export async function internalUser(req, res) {
  const u = await findUser(req.params.id);
  if (!u) return res.status(404).json({ error: 'User not found' });
  res.json({ user: { role: u.role, restaurantId: u.restaurantId, active: u.active, tokenVersion: u.tokenVersion } });
}

/** DELETE /internal/restaurants/:rid/managers   (the restaurant was deleted) */
export async function removeForRestaurant(req, res) {
  const { deletedCount } = await deleteManagersOf(String(req.params.rid).toUpperCase());
  res.json({ deleted: deletedCount });
}
