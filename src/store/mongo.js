import mongoose from 'mongoose';
import { ORDER_STATUSES } from '../constants.js';
import { Order, TenantBilling } from '../models.js';
import { roundMoney } from '../money.js';

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function isObjectId(id) {
  return mongoose.Types.ObjectId.isValid(id) && String(new mongoose.Types.ObjectId(id)) === String(id);
}

export function createMongoStore() {
  return {
    kind: 'mongodb',

    async listOrders(tenantId, { q, status } = {}) {
      const filter = { tenantId };
      if (status) filter.status = status;
      if (q) {
        const regex = new RegExp(escapeRegex(q), 'i');
        filter.$or = [
          { orderNumber: regex },
          { clientName: regex },
          { licensePlate: regex },
          { vehicleVin: regex },
          { vehicleMake: regex },
          { vehicleModel: regex },
        ];
      }
      return Order.find(filter).sort({ orderNumber: -1 }).lean();
    },

    async getOrder(tenantId, id) {
      if (!isObjectId(id)) return null;
      return Order.findOne({ _id: id, tenantId }).lean();
    },

    async findByOrderNumber(tenantId, orderNumber) {
      return Order.findOne({ tenantId, orderNumber }).lean();
    },

    async nextOrderNumber(tenantId) {
      const year = new Date().getFullYear();
      const latest = await Order.find({ tenantId, orderNumber: { $regex: /^DE-\d{4}-(\d+)$/ } })
        .select('orderNumber')
        .lean();
      let max = 1000;
      for (const order of latest) {
        const match = String(order.orderNumber).match(/^DE-\d{4}-(\d+)$/);
        if (match) max = Math.max(max, Number(match[1]));
      }
      return `DE-${year}-${max + 1}`;
    },

    async createOrder(order) {
      try {
        const created = await Order.create(order);
        return created.toObject();
      } catch (error) {
        if (error?.code === 11000) {
          const conflict = new Error('Order number already exists for this tenant');
          conflict.status = 409;
          throw conflict;
        }
        throw error;
      }
    },

    async updateOrder(tenantId, id, patch) {
      if (!isObjectId(id)) return null;
      try {
        return await Order.findOneAndUpdate(
          { _id: id, tenantId },
          { $set: patch },
          { new: true, runValidators: true }
        ).lean();
      } catch (error) {
        if (error?.code === 11000) {
          const conflict = new Error('Order number already exists for this tenant');
          conflict.status = 409;
          throw conflict;
        }
        throw error;
      }
    },

    async deleteOrder(tenantId, id) {
      if (!isObjectId(id)) return false;
      const result = await Order.deleteOne({ _id: id, tenantId });
      return result.deletedCount === 1;
    },

    async getBilling(tenantId) {
      const record = await TenantBilling.findOne({ tenantId }).lean();
      if (record) return record;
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
      const orders = await Order.find({ tenantId }).select('status grandTotal').lean();
      const byStatus = Object.fromEntries(ORDER_STATUSES.map((status) => [status, 0]));
      let totalValue = 0;
      let activeValue = 0;
      for (const order of orders) {
        byStatus[order.status] = (byStatus[order.status] || 0) + 1;
        if (order.status !== 'cancelled') totalValue += order.grandTotal;
        if (order.status === 'pending' || order.status === 'in_progress') {
          activeValue += order.grandTotal;
        }
      }
      return {
        tenantId,
        totalOrders: orders.length,
        byStatus,
        totalValue: roundMoney(totalValue),
        activeValue: roundMoney(activeValue),
        currency: 'EUR',
      };
    },
  };
}
