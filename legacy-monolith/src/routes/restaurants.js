import { Router } from 'express';
import multer from 'multer';
import { Counter, Menu, Restaurant, Activity, logActivity } from '../models/index.js';
import { requireAdmin } from '../middleware/auth.js';
import { asyncHandler, HttpError } from '../middleware/errors.js';
import { uploadMenuImage, deleteImage, deleteRestaurantFolder } from '../config/cloudinary.js';
import { serializeMenu, serializeRestaurant } from '../services/serialize.js';
import { notifyDisplays } from '../services/display.js';
import { connectedCount } from '../services/realtime.js';

const router = Router();
router.use(requireAdmin);

const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED = ['image/png', 'image/jpeg', 'image/webp'];

const upload = multer({
  storage: multer.memoryStorage(), // buffered then streamed to cloud storage; never written to disk
  limits: { fileSize: MAX_BYTES, files: 1 },
  fileFilter: (req, file, cb) => {
    if (ALLOWED.includes(file.mimetype)) return cb(null, true);
    cb(new HttpError(400, `${file.originalname} is not supported. Choose a PNG or JPG image up to 10 MB.`));
  },
});

// Magic-byte check so a renamed file can't masquerade as an image.
function looksLikeImage(buf) {
  if (buf.length < 12) return false;
  const png = buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  const jpg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  const webp = buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP';
  return png || jpg || webp;
}

const ID_RE = /^REST\d{3,}$/;
const formatId = (n) => `REST${String(n).padStart(3, '0')}`;

async function findRestaurant(rid) {
  const id = String(rid).toUpperCase();
  if (!ID_RE.test(id)) throw new HttpError(404, 'Restaurant not found');
  const r = await Restaurant.findOne({ restaurantId: id }).populate('activeMenu');
  if (!r) throw new HttpError(404, 'Restaurant not found');
  return r;
}

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/* ---------- List / search ---------- */
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const filter = {};
    const search = String(req.query.search || '').trim();
    if (search) {
      const rx = new RegExp(escapeRegex(search), 'i');
      filter.$or = [{ name: rx }, { restaurantId: rx }];
    }
    if (['active', 'paused'].includes(req.query.subscription)) filter.subscriptionStatus = req.query.subscription;
    const list = await Restaurant.find(filter).sort({ restaurantId: 1 }).populate('activeMenu');
    res.json({ restaurants: list.map(serializeRestaurant) });
  }),
);

/* ---------- Preview of the next ID (reserved atomically on create) ---------- */
router.get(
  '/next-id',
  asyncHandler(async (req, res) => {
    const c = await Counter.findById('restaurant');
    res.json({ restaurantId: formatId((c?.seq || 0) + 1) });
  }),
);

/* ---------- Create ---------- */
router.post(
  '/',
  asyncHandler(async (req, res) => {
    const name = String(req.body?.name || '').trim();
    if (!name) throw new HttpError(400, 'Restaurant name is required.');
    if (name.length > 120) throw new HttpError(400, 'Restaurant name must be 120 characters or fewer.');

    const counter = await Counter.findByIdAndUpdate(
      'restaurant',
      { $inc: { seq: 1 } },
      { new: true, upsert: true },
    );
    const restaurant = await Restaurant.create({
      restaurantId: formatId(counter.seq),
      name,
      subscriptionStatus: req.body?.subscriptionStatus === 'paused' ? 'paused' : 'active',
    });
    await logActivity(restaurant.restaurantId, 'Restaurant created', name);
    res.status(201).json({ restaurant: serializeRestaurant(restaurant) });
  }),
);

/* ---------- Detail (with draft + history) ---------- */
router.get(
  '/:rid',
  asyncHandler(async (req, res) => {
    const r = await findRestaurant(req.params.rid);
    const [draft, history] = await Promise.all([
      Menu.findOne({ restaurant: r._id, status: 'draft' }),
      Menu.find({ restaurant: r._id, status: { $ne: 'draft' } }).sort({ version: -1 }).limit(20),
    ]);
    res.json({
      restaurant: serializeRestaurant(r),
      draft: serializeMenu(draft),
      history: history.map(serializeMenu),
      connectedDisplays: connectedCount(r.restaurantId),
    });
  }),
);

/* ---------- Rename ---------- */
router.patch(
  '/:rid',
  asyncHandler(async (req, res) => {
    const r = await findRestaurant(req.params.rid);
    const name = String(req.body?.name || '').trim();
    if (!name) throw new HttpError(400, 'Restaurant name is required.');
    const old = r.name;
    r.name = name.slice(0, 120);
    await r.save();
    await logActivity(r.restaurantId, 'Restaurant renamed', `${old} → ${r.name}`);
    await notifyDisplays(r.restaurantId);
    res.json({ restaurant: serializeRestaurant(r) });
  }),
);

/* ---------- Delete (record, menus and cloud objects) ---------- */
router.delete(
  '/:rid',
  asyncHandler(async (req, res) => {
    const r = await findRestaurant(req.params.rid);
    await deleteRestaurantFolder(r.restaurantId);
    await Menu.deleteMany({ restaurant: r._id });
    await r.deleteOne();
    await logActivity(r.restaurantId, 'Restaurant deleted', r.name, 'Applied');
    await notifyDisplays(r.restaurantId);
    res.json({ ok: true });
  }),
);

/* ---------- Subscription ---------- */
router.patch(
  '/:rid/subscription',
  asyncHandler(async (req, res) => {
    const status = req.body?.status;
    if (!['active', 'paused'].includes(status)) throw new HttpError(400, 'Status must be "active" or "paused".');
    const r = await findRestaurant(req.params.rid);
    if (r.subscriptionStatus !== status) {
      r.subscriptionStatus = status;
      r.subscriptionChangedAt = new Date();
      await r.save();
      await logActivity(
        r.restaurantId,
        status === 'active' ? 'Subscription activated' : 'Subscription deactivated',
        status === 'active' ? 'Display access restored' : 'Display access paused',
        'Applied',
      );
      await notifyDisplays(r.restaurantId);
    }
    res.json({ restaurant: serializeRestaurant(r) });
  }),
);

/* ---------- Upload a new menu image (creates a draft in cloud storage) ---------- */
router.post(
  '/:rid/menus',
  upload.single('image'),
  asyncHandler(async (req, res) => {
    const r = await findRestaurant(req.params.rid);
    if (!req.file) throw new HttpError(400, 'Choose a PNG or JPG image to upload.');
    if (!looksLikeImage(req.file.buffer)) {
      throw new HttpError(400, `${req.file.originalname} is not a valid image. Choose a PNG or JPG image up to 10 MB.`);
    }

    // A restaurant has at most one draft: replace an existing one.
    const existingDraft = await Menu.findOne({ restaurant: r._id, status: 'draft' });
    let version;
    if (existingDraft) {
      version = existingDraft.version;
      await deleteImage(existingDraft.storageKey).catch(() => {});
      await existingDraft.deleteOne();
    } else {
      const last = await Menu.findOne({ restaurant: r._id }).sort({ version: -1 });
      version = (last?.version || 0) + 1;
    }

    const result = await uploadMenuImage(req.file.buffer, { restaurantId: r.restaurantId, version });
    const draft = await Menu.create({
      restaurant: r._id,
      restaurantId: r.restaurantId,
      version,
      status: 'draft',
      imageUrl: result.secure_url,
      storageKey: result.public_id,
      originalName: req.file.originalname,
      format: result.format,
      bytes: result.bytes,
      width: result.width,
      height: result.height,
    });
    await logActivity(r.restaurantId, 'Menu image uploaded', `Version ${version} · ${req.file.originalname} · draft`);
    res.status(201).json({ draft: serializeMenu(draft) });
  }),
);

/* ---------- Publish a draft (or roll back to an archived version) ---------- */
router.post(
  '/:rid/menus/:menuId/publish',
  asyncHandler(async (req, res) => {
    const r = await findRestaurant(req.params.rid);
    const menu = await Menu.findOne({ _id: req.params.menuId, restaurant: r._id }).catch(() => null);
    if (!menu) throw new HttpError(404, 'Menu version not found');
    if (menu.status === 'active') throw new HttpError(400, 'This version is already live.');

    const isFirst = !r.activeMenu;
    const wasDraft = menu.status === 'draft';

    await Menu.updateMany({ restaurant: r._id, status: 'active' }, { $set: { status: 'archived' } });
    menu.status = 'active';
    menu.publishedAt = new Date();
    await menu.save();

    r.activeMenu = menu._id;
    r.menuStatus = 'active';
    r.menuVersion = Math.max(r.menuVersion, menu.version);
    r.lastMenuUpdate = menu.publishedAt;
    await r.save();

    const event = !wasDraft
      ? 'Menu rolled back'
      : isFirst
        ? 'First menu published'
        : 'Replacement menu published';
    await logActivity(r.restaurantId, event, `Version ${menu.version} · ${menu.originalName || 'menu'}`);

    const delivered = await notifyDisplays(r.restaurantId);
    if (delivered) {
      await logActivity(r.restaurantId, 'Display update pushed', `${delivered} live display(s) notified`, 'Delivered');
    }
    await r.populate('activeMenu');
    res.json({ restaurant: serializeRestaurant(r), menu: serializeMenu(menu), deliveredTo: delivered });
  }),
);

/* ---------- Discard a draft ---------- */
router.delete(
  '/:rid/menus/:menuId',
  asyncHandler(async (req, res) => {
    const r = await findRestaurant(req.params.rid);
    const menu = await Menu.findOne({ _id: req.params.menuId, restaurant: r._id }).catch(() => null);
    if (!menu) throw new HttpError(404, 'Menu version not found');
    if (menu.status !== 'draft') throw new HttpError(400, 'Only unpublished drafts can be discarded.');
    await deleteImage(menu.storageKey).catch(() => {});
    await menu.deleteOne();
    await logActivity(r.restaurantId, 'Draft discarded', `Version ${menu.version}`, 'Applied');
    res.json({ ok: true });
  }),
);

/* ---------- Activity for a single restaurant ---------- */
router.get(
  '/:rid/activity',
  asyncHandler(async (req, res) => {
    const r = await findRestaurant(req.params.rid);
    const items = await Activity.find({ restaurantId: r.restaurantId }).sort({ createdAt: -1 }).limit(50);
    res.json({ activity: items });
  }),
);

export default router;
