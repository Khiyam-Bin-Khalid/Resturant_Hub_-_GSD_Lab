import mongoose from 'mongoose';

const { Schema } = mongoose;

/** One document per uploaded menu image version: draft → active → archived. */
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

export const Menu = mongoose.model('Menu', menuSchema);
