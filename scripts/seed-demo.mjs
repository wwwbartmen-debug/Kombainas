// scripts/seed-demo.mjs
import 'dotenv/config';
import mongoose from 'mongoose';
import { CURRENCY, DEMO_TENANT_ID, ORDER_STATUSES, TAX_RATE } from '../src/constants.js';
import { getDemoBilling, getDemoOrders } from '../src/demo-data.js';
import { Order, TenantBilling } from '../src/models.js';

async function main() {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    throw new Error('Missing MONGODB_URI environment variable');
  }

  await mongoose.connect(uri);
  await Order.createIndexes();

  const billing = getDemoBilling(DEMO_TENANT_ID);

  // Stripe IDs below are demo placeholders, not real Stripe objects.
  await TenantBilling.updateOne(
    { tenantId: DEMO_TENANT_ID },
    {
      $set: {
        stripeCustomerId: billing.stripeCustomerId,
        stripeSubscriptionId: billing.stripeSubscriptionId,
        planKey: billing.planKey,
        subscriptionStatus: billing.subscriptionStatus,
        currentPeriodEnd: billing.currentPeriodEnd,
        currency: CURRENCY,
      },
    },
    { upsert: true }
  );

  const demoOrders = getDemoOrders(DEMO_TENANT_ID);

  for (const order of demoOrders) {
    if (!ORDER_STATUSES.includes(order.status)) {
      throw new Error(`Unknown order status: ${order.status}`);
    }
    await Order.updateOne(
      { tenantId: DEMO_TENANT_ID, orderNumber: order.orderNumber },
      { $set: order },
      { upsert: true }
    );
  }

  console.log(`Seeded ${demoOrders.length} orders for ${DEMO_TENANT_ID} (${CURRENCY}, ${TAX_RATE}% VAT).`);
  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error('Seed failed:', err);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
