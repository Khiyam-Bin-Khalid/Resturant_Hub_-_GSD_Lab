import mongoose from 'mongoose';

/**
 * One document per activation or renewal, never overwritten: together they are the history.
 * Exactly one per restaurant has isCurrent = true.
 */
const subscriptionSchema = new mongoose.Schema(
  {
    restaurantId: { type: String, required: true },
    planName: { type: String, required: true },
    durationMonths: { type: Number, required: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    extendedFrom: { type: Date, default: null }, // renewed early: remaining time up to this date was added
    status: { type: String, enum: ['active', 'paused', 'expired', 'replaced'], default: 'active' },
    isCurrent: { type: Boolean, default: true },
    paymentAmount: { type: Number, min: 0, default: null },
    paymentStatus: { type: String, enum: ['pending', 'recorded', 'waived'], default: 'pending' },
    activatedBy: String,
    request: { type: mongoose.Schema.Types.ObjectId, ref: 'SubscriptionRequest', default: null },
  },
  { timestamps: true },
);
subscriptionSchema.index({ restaurantId: 1, createdAt: -1 });
subscriptionSchema.index({ restaurantId: 1 }, { name: 'one_current', unique: true, partialFilterExpression: { isCurrent: true } });

export const Subscription = mongoose.model('Subscription', subscriptionSchema);
