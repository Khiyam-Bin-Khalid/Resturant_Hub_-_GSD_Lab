import mongoose from 'mongoose';

/** A manager's plan choice, waiting for the super admin. */
const requestSchema = new mongoose.Schema(
  {
    restaurantId: { type: String, required: true, index: true },
    requestedPlan: { type: String, required: true },
    durationMonths: { type: Number, required: true },
    price: { type: Number, default: null }, // plan price when requested
    requestStatus: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending', index: true },
    requestedBy: String,
    requestedAt: { type: Date, default: Date.now },
    approvedAt: { type: Date, default: null },
    decidedAt: { type: Date, default: null },
    decidedBy: String,
  },
  { timestamps: true, collection: 'subscriptionRequests' },
);
requestSchema.index(
  { restaurantId: 1 },
  { name: 'one_pending', unique: true, partialFilterExpression: { requestStatus: 'pending' } },
);

export const SubscriptionRequest = mongoose.model('SubscriptionRequest', requestSchema);
