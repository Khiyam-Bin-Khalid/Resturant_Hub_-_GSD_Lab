import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema(
  {
    audience: { type: String, enum: ['admin', 'manager'], required: true },
    restaurantId: { type: String, required: true },
    notificationType: {
      type: String,
      enum: ['subscription_requested', 'subscription_expired', 'subscription_activated', 'subscription_renewed', 'subscription_rejected'],
      required: true,
    },
    title: { type: String, required: true },
    message: { type: String, default: '' },
    details: { type: [{ _id: false, label: String, value: String }], default: [] }, // shown as label / value rows
    isRead: { type: Boolean, default: false },
    dedupeKey: { type: String, required: true, unique: true }, // one notification per event
  },
  { timestamps: true },
);
notificationSchema.index({ audience: 1, restaurantId: 1, createdAt: -1 });

export const Notification = mongoose.model('Notification', notificationSchema);
