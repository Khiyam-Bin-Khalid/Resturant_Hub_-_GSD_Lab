import mongoose from 'mongoose';

const { Schema, model } = mongoose;

/* ---------- Administrator ---------- */
const adminSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, default: 'Central administrator' },
    passwordHash: { type: String, required: true },
    lastLoginAt: Date,
  },
  { timestamps: true },
);
export const Admin = model('Admin', adminSchema);

/* ---------- Atomic counters (restaurant ID sequence) ---------- */
const counterSchema = new Schema({ _id: String, seq: { type: Number, default: 0 } });
export const Counter = model('Counter', counterSchema);

/* ---------- Restaurant ---------- */
const restaurantSchema = new Schema(
  {
    restaurantId: { type: String, required: true, unique: true, index: true }, // e.g. REST001
    name: { type: String, required: true, trim: true, maxlength: 120 },
    subscriptionStatus: { type: String, enum: ['active', 'paused'], default: 'active' },
    subscriptionChangedAt: { type: Date, default: Date.now },

    // Denormalised pointer to the live menu for fast display lookups
    activeMenu: { type: Schema.Types.ObjectId, ref: 'Menu', default: null },
    menuStatus: { type: String, enum: ['active', 'inactive'], default: 'inactive' },
    menuVersion: { type: Number, default: 0 }, // latest published version number
    lastMenuUpdate: { type: Date, default: null },

    // Last time any display for this restaurant checked in
    displayLastSeen: { type: Date, default: null },
  },
  { timestamps: true },
);
export const Restaurant = model('Restaurant', restaurantSchema);

/* ---------- Menu (one document per uploaded image version) ---------- */
const menuSchema = new Schema(
  {
    restaurant: { type: Schema.Types.ObjectId, ref: 'Restaurant', required: true, index: true },
    restaurantId: { type: String, required: true, index: true },
    version: { type: Number, required: true },
    status: { type: String, enum: ['draft', 'active', 'archived'], default: 'draft', index: true },

    imageUrl: { type: String, required: true },
    storageKey: { type: String, required: true }, // Cloudinary public_id (object key)
    originalName: String,
    format: String,
    bytes: Number,
    width: Number,
    height: Number,

    uploadedAt: { type: Date, default: Date.now },
    publishedAt: Date,
  },
  { timestamps: true },
);
menuSchema.index({ restaurant: 1, version: 1 }, { unique: true });
export const Menu = model('Menu', menuSchema);

/* ---------- Activity log ---------- */
const activitySchema = new Schema(
  {
    restaurantId: { type: String, default: null, index: true },
    event: { type: String, required: true },
    details: { type: String, default: '' },
    result: { type: String, default: 'Success' },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
activitySchema.index({ createdAt: -1 });
export const Activity = model('Activity', activitySchema);

export async function logActivity(restaurantId, event, details = '', result = 'Success') {
  try {
    await Activity.create({ restaurantId, event, details, result });
  } catch (err) {
    console.error('[activity] failed to log:', err.message);
  }
}
