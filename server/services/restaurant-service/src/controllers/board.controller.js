import { serializeBoard } from '../utils/serializers.js';
import { addCategory, addItem, deleteCategory, deleteItem, getBoard, renameCategory, updateItem } from '../services/board.service.js';

/** Every change answers with the whole updated menu. */
const reply = (res, board, status = 200) => res.status(status).json({ menu: serializeBoard(board) });

/** GET /api/menu/:rid */
export const show = async (req, res) => reply(res, await getBoard(req.restaurant.restaurantId));

/** POST /api/menu/categories · PUT, DELETE /api/menu/categories/:id */
export const createCategory = async (req, res) => reply(res, await addCategory(req.restaurant, req.category), 201);
export const editCategory = async (req, res) => reply(res, await renameCategory(req.restaurant, req.params.id, req.category));
export const removeCategory = async (req, res) => reply(res, await deleteCategory(req.restaurant, req.params.id));

/** POST /api/menu/items · PUT, DELETE /api/menu/items/:id */
export const createItem = async (req, res) => reply(res, await addItem(req.restaurant, req.item), 201);
export const editItem = async (req, res) => reply(res, await updateItem(req.restaurant, req.params.id, req.item));
export const removeItem = async (req, res) => reply(res, await deleteItem(req.restaurant, req.params.id));
