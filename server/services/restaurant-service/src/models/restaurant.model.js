import mongoose from 'mongoose';

const { Schema } = mongoose;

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

    // Last time any screen of this restaurant checked in (reported by display-service)
    displayLastSeen: { type: Date, default: null },
  },
  { timestamps: true },
);

export const Restaurant = mongoose.model('Restaurant', restaurantSchema);
