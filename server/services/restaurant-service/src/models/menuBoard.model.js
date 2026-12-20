import mongoose from 'mongoose';

const { Schema } = mongoose;

const categorySchema = new Schema({ name: { type: String, required: true, trim: true, maxlength: 60 } });

const itemSchema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  description: { type: String, default: '', trim: true, maxlength: 240 },
  price: { type: Number, required: true, min: 0 },
  categoryId: { type: Schema.Types.ObjectId, required: true },
  available: { type: Boolean, default: true },
  image: { url: String, storageKey: String }, // optional photo
});

/**
 * The dynamic menu: one document per restaurant, so a display reads its whole menu at once.
 * (The `menus` collection holds the uploaded menu image versions.)
 */
const menuBoardSchema = new Schema(
  {
    restaurantId: { type: String, required: true, unique: true },
    revision: { type: Number, default: 0 }, // +1 on every change
    categories: [categorySchema],
    items: [itemSchema],
  },
  { timestamps: true },
);

export const MenuBoard = mongoose.model('MenuBoard', menuBoardSchema);
