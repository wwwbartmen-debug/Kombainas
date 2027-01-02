import { randomUUID } from 'node:crypto';
import { DEMO_TENANT_ID, ORDER_STATUSES } from '../constants.js';
import { getDemoBilling, getDemoOrders } from '../demo-data.js';
import { roundMoney } from '../money.js';

function clone(value) {
  return structuredClone(value);
}

function now() {
  return new Date();
}

function matchesSearch(order, query) {
  if (!query) return true;
  const haystack = [
    order.orderNumber,
    order.clientName,
    order.licensePlate,
    order.vehicleVin,
    order.vehicleMake,
    order.vehicleModel,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  return haystack.includes(query.toLowerCase());
}

export function createMemoryStore({ seedDemo = true } = {}) {
  const orders = new Map();
  const billing = new Map();

  function putOrder(order) {
    const id = order.id || order._id || randomUUID();
    const stored = {
      ...clone(order),
      id,
      _id: id,
      createdAt: order.createdAt || now(),
      updatedAt: order.updatedAt || now(),
    };
    orders.set(id, stored);
    return clone(stored);
  }

  function seed() {
    orders.clear();
    billing.clear();
    for (const tenantId of [DEMO_TENANT_ID, `${DEMO_TENANT_ID}_preview`]) {
      const demoBilling = getDemoBilling(tenantId);
      billing.set(tenantId, { ...demoBilling, createdAt: now(), updatedAt: now() });
      for (const order of getDemoOrders(tenantId)) {
        putOrder(order);
      }
    }
  }

  if (seedDemo) seed();

  return {
    kind: 'memory',

    async reset() {
      seed();
    },

    async listOrders(tenantId, { q, status } = {}) {
      return [...orders.values()]
        .filter((order) => order.tenantId === tenantId)
        .filter((order) => (status ? order.status === status : true))
        .filter((order) => matchesSearch(order, q))
        .sort((a, b) => String(b.orderNumber).localeCompare(String(a.orderNumber)))
        .map(clone);
    },

    async getOrder(tenantId, id) {
      const order = orders.get(id);
      if (!order || order.tenantId !== tenantId) return null;
      return clone(order);
    },

    async findByOrderNumber(tenantId, orderNumber) {
      return (
        [...orders.values()].find(
          (order) => order.tenantId === tenantId && order.orderNumber === orderNumber
        ) || null
      );
    },

    async nextOrderNumber(tenantId) {
      const year = new Date().getFullYear();
      const prefix = `DE-${year}-`;
      let max = 1000;
      for (const order of orders.values()) {
        if (order.tenantId !== tenantId) continue;
        const match = String(order.orderNumber).match(/^DE-\d{4}-(\d+)$/);
        if (match) max = Math.max(max, Number(match[1]));
      }
      return `${prefix}${max + 1}`;
    },

    async createOrder(order) {
      const existing = await this.findByOrderNumber(order.tenantId, order.orderNumber);
      if (existing) {
        const error = new Error('Order number already exists for this tenant');
        error.status = 409;
        throw error;
      }
      return putOrder(order);
    },

    async updateOrder(tenantId, id, patch) {
      const current = orders.get(id);
      if (!current || current.tenantId !== tenantId) return null;
      if (patch.orderNumber && patch.orderNumber !== current.orderNumber) {
        const clash = await this.findByOrderNumber(tenantId, patch.orderNumber);
        if (clash && clash.id !== id) {
          const error = new Error('Order number already exists for this tenant');
          error.status = 409;
          throw error;
        }
      }
      const updated = {
        ...current,
        ...clone(patch),
        id,
        _id: id,
        tenantId,
        updatedAt: now(),
      };
      orders.set(id, updated);
      return clone(updated);
    },

    async deleteOrder(tenantId, id) {
      const current = orders.get(id);
      if (!current || current.tenantId !== tenantId) return false;
      orders.delete(id);
      return true;
    },

    async getBilling(tenantId) {
      const record = billing.get(tenantId);
      if (record) return clone(record);
      return {
        tenantId,
        planKey: 'starter',
        subscriptionStatus: 'inactive',
        currentPeriodEnd: null,
        currency: 'EUR',
        stripeCustomerId: null,
        stripeSubscriptionId: null,
      };
    },

    async getStats(tenantId) {
      const tenantOrders = [...orders.values()].filter((order) => order.tenantId === tenantId);
      const byStatus = Object.fromEntries(ORDER_STATUSES.map((status) => [status, 0]));
      let totalValue = 0;
      let activeValue = 0;
      for (const order of tenantOrders) {
        byStatus[order.status] = (byStatus[order.status] || 0) + 1;
        if (order.status !== 'cancelled') {
          totalValue += order.grandTotal;
        }
        if (order.status === 'pending' || order.status === 'in_progress') {
          activeValue += order.grandTotal;
        }
      }
      return {
        tenantId,
        totalOrders: tenantOrders.length,
        byStatus,
        totalValue: roundMoney(totalValue),
        activeValue: roundMoney(activeValue),
        currency: 'EUR',
      };
    },
  };
}
