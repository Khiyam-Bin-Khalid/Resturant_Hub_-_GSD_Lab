import mongoose from 'mongoose';

const activitySchema = new mongoose.Schema(
  {
    restaurantId: { type: String, default: null, index: true },
    event: { type: String, required: true, maxlength: 200 },
    details: { type: String, default: '', maxlength: 500 },
    result: { type: String, default: 'Success', maxlength: 40 },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
activitySchema.index({ createdAt: -1 });

export const Activity = mongoose.model('Activity', activitySchema);
