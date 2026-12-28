import mongoose from 'mongoose';
import {
  CURRENCY,
  DEFAULT_PLAN_KEY,
  DEFAULT_SUBSCRIPTION_STATUS,
  ITEM_TYPES,
  ORDER_STATUSES,
  TAX_RATE,
} from './constants.js';

const tenantBillingSchema = new mongoose.Schema(
  {
    tenantId: { type: String, required: true, unique: true },
    stripeCustomerId: String,
    stripeSubscriptionId: String,
    planKey: { type: String, default: DEFAULT_PLAN_KEY },
    subscriptionStatus: { type: String, default: DEFAULT_SUBSCRIPTION_STATUS },
    currentPeriodEnd: Date,
    currency: { type: String, default: CURRENCY },
  },
  { timestamps: true }
);

const orderItemSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ITEM_TYPES, required: true },
    description: { type: String, required: true },
    quantity: { type: Number, required: true },
    unitPrice: { type: Number, required: true },
    total: { type: Number, required: true },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    tenantId: { type: String, required: true },
    orderNumber: { type: String, required: true },
    clientName: { type: String, required: true },
    clientPhone: String,
    vehicleVin: String,
    vehicleMake: String,
    vehicleModel: String,
    licensePlate: String,
    status: { type: String, enum: ORDER_STATUSES, default: 'pending' },
    items: [orderItemSchema],
    subtotal: { type: Number, required: true },
    taxRate: { type: Number, required: true, default: TAX_RATE },
    taxAmount: { type: Number, required: true },
    grandTotal: { type: Number, required: true },
    currency: { type: String, default: CURRENCY },
  },
  { timestamps: true }
);

orderSchema.index({ tenantId: 1, orderNumber: 1 }, { unique: true });

export const TenantBilling =
  mongoose.models.TenantBilling || mongoose.model('TenantBilling', tenantBillingSchema);

export const Order = mongoose.models.Order || mongoose.model('Order', orderSchema);

export { ORDER_STATUSES, TAX_RATE, CURRENCY };
