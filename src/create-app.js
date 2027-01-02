import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { DEMO_TENANT_ID, ORDER_STATUSES, TAX_RATE } from './constants.js';
import { calculateOrderTotals } from './money.js';
import { serializeBilling, serializeOrder } from './serialize.js';
import { getIdentity } from '../cursor/identity.js';
import { normalizeTenantId, validateOrderPayload, ValidationError } from './validation.js';

const MAX_ORDERS_PER_TENANT = 200;

function tenantIdForViewer(identity, baseTenantId) {
  const base = normalizeTenantId(baseTenantId, DEMO_TENANT_ID);
  if (identity?.stage === 'preview') {
    return `${base}_preview`.slice(0, 64);
  }
  return base;
}

// Factory used by tests and by the hosted src/app.js entry.

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

function applyTotals(order) {
  const totals = calculateOrderTotals(order.items, TAX_RATE);
  return { ...order, ...totals };
}

function redactMongoUri(value) {
  return String(value || '').replace(/mongodb(\+srv)?:\/\/\S+/gi, '[redacted]');
}

export function createApp({
  store,
  getStore,
  defaultTenantId = process.env.DEFAULT_TENANT_ID || DEMO_TENANT_ID,
} = {}) {
  const resolveStore =
    typeof getStore === 'function' ? getStore : store ? async () => store : null;
  if (!resolveStore) {
    throw new Error('createApp requires a store');
  }

  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));
  app.use(express.static(path.join(__dirname, '..', 'public')));

  app.use(
    '/api',
    asyncHandler(async (req, res, next) => {
      const identity = await getIdentity(req);
      if (!identity.verified) {
        return res.status(401).json({ error: 'Sign in required' });
      }
      req.identity = identity;
      req.tenantId = tenantIdForViewer(identity, defaultTenantId);
      try {
        req.store = await resolveStore();
      } catch (error) {
        console.error('Store init failed:', redactMongoUri(error?.message || error));
        return res.status(503).json({ error: 'Database unavailable' });
      }
      next();
    })
  );

  app.get('/api/health', (req, res) => {
    res.json({
      ok: true,
      storage: req.store.kind,
      tenantId: req.tenantId,
      taxRate: TAX_RATE,
      currency: 'EUR',
    });
  });

  app.get(
    '/api/billing',
    asyncHandler(async (req, res) => {
      const billing = await req.store.getBilling(req.tenantId);
      res.json(serializeBilling(billing));
    })
  );

  app.get(
    '/api/stats',
    asyncHandler(async (req, res) => {
      const stats = await req.store.getStats(req.tenantId);
      const billing = await req.store.getBilling(req.tenantId);
      res.json({
        ...stats,
        planKey: billing.planKey,
        subscriptionStatus: billing.subscriptionStatus,
      });
    })
  );

  app.get(
    '/api/orders',
    asyncHandler(async (req, res) => {
      const status = req.query.status ? String(req.query.status) : undefined;
      if (status && !ORDER_STATUSES.includes(status)) {
        throw new ValidationError('Invalid status filter', [
          `status must be one of: ${ORDER_STATUSES.join(', ')}`,
        ]);
      }
      const q = req.query.q ? String(req.query.q).trim() : undefined;
      const orders = await req.store.listOrders(req.tenantId, { q, status });
      res.json({ orders: orders.map(serializeOrder) });
    })
  );

  app.get(
    '/api/orders/:id',
    asyncHandler(async (req, res) => {
      const order = await req.store.getOrder(req.tenantId, req.params.id);
      if (!order) {
        return res.status(404).json({ error: 'Order not found' });
      }
      res.json(serializeOrder(order));
    })
  );

  app.post(
    '/api/orders',
    asyncHandler(async (req, res) => {
      const payload = validateOrderPayload(req.body, { partial: false });
      const existingOrders = await req.store.listOrders(req.tenantId);
      if (existingOrders.length >= MAX_ORDERS_PER_TENANT) {
        return res.status(429).json({ error: 'Order limit reached for this workshop' });
      }
      const orderNumber = payload.orderNumber || (await req.store.nextOrderNumber(req.tenantId));
      const order = applyTotals({
        tenantId: req.tenantId,
        orderNumber,
        clientName: payload.clientName,
        clientPhone: payload.clientPhone,
        vehicleVin: payload.vehicleVin,
        vehicleMake: payload.vehicleMake,
        vehicleModel: payload.vehicleModel,
        licensePlate: payload.licensePlate,
        status: payload.status || 'pending',
        items: payload.items,
      });
      const created = await req.store.createOrder(order);
      res.status(201).json(serializeOrder(created));
    })
  );

  app.put(
    '/api/orders/:id',
    asyncHandler(async (req, res) => {
      await updateOrder(req, res, { partial: false });
    })
  );

  app.patch(
    '/api/orders/:id',
    asyncHandler(async (req, res) => {
      await updateOrder(req, res, { partial: true });
    })
  );

  async function updateOrder(req, res, { partial }) {
    const existing = await req.store.getOrder(req.tenantId, req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'Order not found' });
    }

    const payload = validateOrderPayload(req.body, { partial });
    const merged = {
      orderNumber: payload.orderNumber ?? existing.orderNumber,
      clientName: payload.clientName ?? existing.clientName,
      clientPhone: payload.clientPhone !== undefined ? payload.clientPhone : existing.clientPhone,
      vehicleVin: payload.vehicleVin !== undefined ? payload.vehicleVin : existing.vehicleVin,
      vehicleMake: payload.vehicleMake !== undefined ? payload.vehicleMake : existing.vehicleMake,
      vehicleModel: payload.vehicleModel !== undefined ? payload.vehicleModel : existing.vehicleModel,
      licensePlate: payload.licensePlate !== undefined ? payload.licensePlate : existing.licensePlate,
      status: payload.status ?? existing.status,
      items: payload.items ?? existing.items,
    };

    if (!partial) {
      validateOrderPayload(merged, { partial: false });
    }

    const next = applyTotals(merged);
    const updated = await req.store.updateOrder(req.tenantId, req.params.id, next);
    if (!updated) {
      return res.status(404).json({ error: 'Order not found' });
    }
    res.json(serializeOrder(updated));
  }

  app.delete(
    '/api/orders/:id',
    asyncHandler(async (req, res) => {
      const deleted = await req.store.deleteOrder(req.tenantId, req.params.id);
      if (!deleted) {
        return res.status(404).json({ error: 'Order not found' });
      }
      res.status(204).end();
    })
  );

  app.use('/api', (req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
  });

  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    const status = error.status || 500;
    const body = {
      error: error.message || 'Internal server error',
    };
    if (error.details) body.details = error.details;
    if (status >= 500) {
      console.error(error);
    }
    res.status(status).json(body);
  });

  return app;
}
