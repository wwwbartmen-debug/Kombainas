import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/create-app.js';
import { createMemoryStore } from '../src/store/memory.js';

const TENANT = 'tenant_demo_de';

function listen(app) {
  return new Promise((resolve) => {
    const server = app.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${port}` });
    });
  });
}

async function request(baseUrl, path, { method = 'GET', body, tenantId = TENANT } = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(tenantId ? { 'X-Tenant-Id': tenantId } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await response.text();
  const data = text ? JSON.parse(text) : null;
  return { status: response.status, data };
}

describe('orders API', () => {
  let server;
  let baseUrl;
  let store;

  before(async () => {
    store = createMemoryStore({ seedDemo: true });
    const app = createApp({ store, defaultTenantId: TENANT });
    ({ server, baseUrl } = await listen(app));
  });

  after(async () => {
    await new Promise((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
  });

  it('serves health, billing, stats, and seeded demo orders', async () => {
    const health = await request(baseUrl, '/api/health');
    assert.equal(health.status, 200);
    assert.equal(health.data.storage, 'memory');
    assert.equal(health.data.taxRate, 19);

    const billing = await request(baseUrl, '/api/billing');
    assert.equal(billing.status, 200);
    assert.equal(billing.data.planKey, 'pro');
    assert.equal(billing.data.currency, 'EUR');

    const stats = await request(baseUrl, '/api/stats');
    assert.equal(stats.status, 200);
    assert.equal(stats.data.totalOrders, 3);
    assert.equal(stats.data.byStatus.in_progress, 1);
    assert.equal(stats.data.planKey, 'pro');

    const list = await request(baseUrl, '/api/orders');
    assert.equal(list.status, 200);
    assert.equal(list.data.orders.length, 3);
    const numbers = list.data.orders.map((order) => order.orderNumber).sort();
    assert.deepEqual(numbers, ['DE-2026-1001', 'DE-2026-1002', 'DE-2026-1003']);
  });

  it('searches and filters orders', async () => {
    const byClient = await request(baseUrl, '/api/orders?q=Weber');
    assert.equal(byClient.data.orders.length, 1);
    assert.equal(byClient.data.orders[0].clientName, 'Autohaus Weber GmbH');

    const byPlate = await request(baseUrl, '/api/orders?q=M-LH');
    assert.equal(byPlate.data.orders[0].orderNumber, 'DE-2026-1002');

    const byMake = await request(baseUrl, '/api/orders?q=Ford');
    assert.equal(byMake.data.orders[0].vehicleMake, 'Ford');

    const pending = await request(baseUrl, '/api/orders?status=pending');
    assert.equal(pending.data.orders.length, 1);
    assert.equal(pending.data.orders[0].orderNumber, 'DE-2026-1003');
  });

  it('creates an order and recalculates VAT server-side', async () => {
    const created = await request(baseUrl, '/api/orders', {
      method: 'POST',
      body: {
        clientName: 'Testkunde Berlin',
        clientPhone: '+49 30 111111',
        vehicleMake: 'Audi',
        vehicleModel: 'A4',
        licensePlate: 'B-TK 100',
        vehicleVin: 'WAUZZZ8K9AA000001',
        items: [
          { type: 'labor', description: 'Diagnose', quantity: 1, unitPrice: 100, total: 1 },
          { type: 'part', description: 'Filter', quantity: 2, unitPrice: 12.5, total: 1 },
        ],
        subtotal: 1,
        taxAmount: 1,
        grandTotal: 1,
      },
    });

    assert.equal(created.status, 201);
    assert.equal(created.data.subtotal, 125);
    assert.equal(created.data.taxAmount, 23.75);
    assert.equal(created.data.grandTotal, 148.75);
    assert.equal(created.data.taxRate, 19);
    assert.match(created.data.orderNumber, /^DE-\d{4}-\d+$/);

    const fetched = await request(baseUrl, `/api/orders/${created.data.id}`);
    assert.equal(fetched.status, 200);
    assert.equal(fetched.data.clientName, 'Testkunde Berlin');
  });

  it('updates order items, status, and rejects invalid payloads', async () => {
    const list = await request(baseUrl, '/api/orders?q=DE-2026-1003');
    const order = list.data.orders[0];

    const patched = await request(baseUrl, `/api/orders/${order.id}`, {
      method: 'PATCH',
      body: { status: 'in_progress' },
    });
    assert.equal(patched.status, 200);
    assert.equal(patched.data.status, 'in_progress');
    assert.equal(patched.data.grandTotal, 245.14);

    const updated = await request(baseUrl, `/api/orders/${order.id}`, {
      method: 'PUT',
      body: {
        clientName: order.clientName,
        clientPhone: order.clientPhone,
        vehicleMake: order.vehicleMake,
        vehicleModel: order.vehicleModel,
        licensePlate: order.licensePlate,
        vehicleVin: order.vehicleVin,
        status: 'completed',
        items: [{ type: 'labor', description: 'Fahrwerk Vermessung', quantity: 2, unitPrice: 110 }],
      },
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.data.subtotal, 220);
    assert.equal(updated.data.taxAmount, 41.8);
    assert.equal(updated.data.grandTotal, 261.8);

    const invalid = await request(baseUrl, '/api/orders', {
      method: 'POST',
      body: { clientName: '', items: [] },
    });
    assert.equal(invalid.status, 400);
    assert.ok(invalid.data.details.length > 0);
  });

  it('ignores a spoofed tenant header and deletes orders', async () => {
    await store.createOrder({
      tenantId: 'tenant_other_de',
      orderNumber: 'DE-2026-9001',
      clientName: 'Other Tenant GmbH',
      status: 'pending',
      items: [{ type: 'labor', description: 'Check', quantity: 1, unitPrice: 50, total: 50 }],
      subtotal: 50,
      taxRate: 19,
      taxAmount: 9.5,
      grandTotal: 59.5,
      currency: 'EUR',
    });

    const spoofed = await request(baseUrl, '/api/orders?q=Other Tenant', {
      tenantId: 'tenant_other_de',
    });
    assert.equal(spoofed.status, 200);
    assert.equal(spoofed.data.orders.length, 0);

    const created = await request(baseUrl, '/api/orders', {
      method: 'POST',
      tenantId: 'tenant_other_de',
      body: {
        clientName: 'Header Spoof GmbH',
        items: [{ type: 'labor', description: 'Check', quantity: 1, unitPrice: 50 }],
      },
    });
    assert.equal(created.status, 201);
    assert.equal(created.data.tenantId, TENANT);

    const deleted = await request(baseUrl, `/api/orders/${created.data.id}`, {
      method: 'DELETE',
    });
    assert.equal(deleted.status, 204);

    const missing = await request(baseUrl, `/api/orders/${created.data.id}`);
    assert.equal(missing.status, 404);
  });
});

describe('orders API identity', () => {
  let server;
  let baseUrl;
  const previousAppId = process.env.CURSOR_APP_ID;

  before(async () => {
    process.env.CURSOR_APP_ID = 'app_test_kombainas';
    const store = createMemoryStore({ seedDemo: true });
    const app = createApp({ store, defaultTenantId: TENANT });
    ({ server, baseUrl } = await listen(app));
  });

  after(async () => {
    if (previousAppId === undefined) delete process.env.CURSOR_APP_ID;
    else process.env.CURSOR_APP_ID = previousAppId;
    await new Promise((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
  });

  it('rejects API calls when no signed-in viewer is present', async () => {
    const health = await request(baseUrl, '/api/health');
    assert.equal(health.status, 401);
    const page = await fetch(`${baseUrl}/`);
    assert.equal(page.status, 200);
  });
});

describe('dashboard root page', () => {
  it('still renders when the database store cannot start', async () => {
    const app = createApp({
      getStore: async () => {
        throw new Error('Database unavailable');
      },
    });
    const { server, baseUrl } = await listen(app);
    try {
      const page = await fetch(`${baseUrl}/`);
      assert.equal(page.status, 200);
      const html = await page.text();
      assert.match(html, /Kombainas/);
    } finally {
      await new Promise((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
    }
  });
});
