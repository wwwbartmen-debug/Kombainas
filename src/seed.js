import { CURRENCY, DEMO_TENANT_ID, ORDER_STATUSES, TAX_RATE } from './constants.js';
import { getDemoBilling, getDemoOrders } from './demo-data.js';
import { Order, TenantBilling } from './models.js';

export const DEMO_TENANT_IDS = [DEMO_TENANT_ID, `${DEMO_TENANT_ID}_preview`];

export async function seedDemoTenants(tenantIds = DEMO_TENANT_IDS) {
  await Order.createIndexes();

  for (const tenantId of tenantIds) {
    const billing = getDemoBilling(tenantId);
    await TenantBilling.updateOne(
      { tenantId },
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

    for (const order of getDemoOrders(tenantId)) {
      if (!ORDER_STATUSES.includes(order.status)) {
        throw new Error(`Unknown order status: ${order.status}`);
      }
      await Order.updateOne(
        { tenantId, orderNumber: order.orderNumber },
        { $set: order },
        { upsert: true }
      );
    }
  }

  return {
    tenants: tenantIds,
    ordersPerTenant: getDemoOrders().length,
    currency: CURRENCY,
    taxRate: TAX_RATE,
  };
}
