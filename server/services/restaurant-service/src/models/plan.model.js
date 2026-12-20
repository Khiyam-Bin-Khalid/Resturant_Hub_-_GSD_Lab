import mongoose from 'mongoose';

/** The four subscription plans. Names and prices are edited by the super admin. */
const planSchema = new mongoose.Schema(
  {
    durationMonths: { type: Number, enum: [3, 6, 9, 12], required: true, unique: true },
    name: { type: String, required: true, trim: true, maxlength: 40 },
    price: { type: Number, min: 0, default: null }, // null: not configured yet
  },
  { timestamps: true },
);

export const Plan = mongoose.model('Plan', planSchema);
