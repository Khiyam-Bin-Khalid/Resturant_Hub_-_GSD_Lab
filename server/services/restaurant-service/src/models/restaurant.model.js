import mongoose from 'mongoose';

const { Schema } = mongoose;

const restaurantSchema = new Schema(
  {
    restaurantId: { type: String, required: true, unique: true, index: true }, // e.g. REST001
    name: { type: String, required: true, trim: true, maxlength: 120 },
    nameLocked: { type: Boolean, default: false }, // true: only the super admin may rename

    // none: no plan yet · active · paused (deactivated by the admin) · expired.
    // Always read it through effectiveSubscriptionStatus(), which also checks the expiry date.
    subscriptionStatus: { type: String, enum: ['none', 'active', 'paused', 'expired'], default: 'none' },
    subscriptionChangedAt: { type: Date, default: Date.now },
    // Copy of the current subscription's endDate for fast display checks.
    // null + active = access granted before plans existed: open-ended until a plan is activated.
    subscriptionEndsAt: { type: Date, default: null },
    planName: { type: String, default: null },

    // Image menu: denormalised pointer to the live version for fast display lookups
    activeMenu: { type: Schema.Types.ObjectId, ref: 'Menu', default: null },
    menuStatus: { type: String, enum: ['active', 'inactive'], default: 'inactive' },
    menuVersion: { type: Number, default: 0 }, // latest published version number
    lastMenuUpdate: { type: Date, default: null },

    // Dynamic menu (menuboards collection): number of items, kept for lists and statistics
    boardItemCount: { type: Number, default: 0 },

    // Customer display customization
    backgroundImage: {
      type: new Schema({ url: String, storageKey: String, originalName: String, bytes: Number, uploadedAt: Date }, { _id: false }),
      default: null,
    },
    display: {
      mode: { type: String, enum: ['board', 'image'] }, // unset: image when one is published, otherwise board
      overlay: { type: Number, min: 0, max: 90 }, // % darkness over the background image
      showDescriptions: Boolean,
      soldOut: { type: String, enum: ['label', 'hide'] },
    },

    // Last time any screen of this restaurant checked in (reported by display-service)
    displayLastSeen: { type: Date, default: null },
  },
  { timestamps: true },
);
restaurantSchema.index({ subscriptionStatus: 1, subscriptionEndsAt: 1 }); // expiry job

export const Restaurant = mongoose.model('Restaurant', restaurantSchema);
