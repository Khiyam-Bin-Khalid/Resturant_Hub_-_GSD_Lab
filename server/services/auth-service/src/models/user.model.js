import mongoose from 'mongoose';

export const ROLES = { ADMIN: 'super_admin', MANAGER: 'restaurant_manager' };

/** Everyone who can sign in. A restaurant manager belongs to exactly one restaurant. */
const userSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: Object.values(ROLES), required: true },
    restaurantId: { type: String, default: null, index: true }, // REST001; null for the super admin
    active: { type: Boolean, default: true },
    tokenVersion: { type: Number, default: 0 }, // bumped on password reset / deactivation: ends open sessions
    lastLoginAt: Date,
  },
  { timestamps: true },
);

export const User = mongoose.model('User', userSchema);
