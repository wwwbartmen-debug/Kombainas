import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeTenantId, validateOrderPayload, ValidationError } from '../src/validation.js';

const validOrder = {
  clientName: 'Autohaus Weber GmbH',
  status: 'pending',
  items: [{ type: 'labor', description: 'Diagnose', quantity: 1, unitPrice: 95 }],
};

describe('order validation', () => {
  it('accepts a complete work order payload', () => {
    const result = validateOrderPayload(validOrder);
    assert.equal(result.clientName, 'Autohaus Weber GmbH');
    assert.equal(result.items[0].type, 'labor');
    assert.equal(result.status, 'pending');
  });

  it('rejects missing client name, empty items, and unknown status', () => {
    assert.throws(() => validateOrderPayload({ ...validOrder, clientName: '  ' }), ValidationError);
    assert.throws(() => validateOrderPayload({ ...validOrder, items: [] }), ValidationError);
    assert.throws(() => validateOrderPayload({ ...validOrder, status: 'archived' }), ValidationError);
  });

  it('rejects invalid line items', () => {
    assert.throws(
      () =>
        validateOrderPayload({
          ...validOrder,
          items: [{ type: 'service', description: 'X', quantity: 1, unitPrice: 10 }],
        }),
      ValidationError
    );
    assert.throws(
      () =>
        validateOrderPayload({
          ...validOrder,
          items: [{ type: 'part', description: 'Filter', quantity: 0, unitPrice: 10 }],
        }),
      ValidationError
    );
    assert.throws(
      () =>
        validateOrderPayload({
          ...validOrder,
          items: [{ type: 'part', description: 'Filter', quantity: 1, unitPrice: -1 }],
        }),
      ValidationError
    );
  });

  it('allows partial status-only updates', () => {
    const result = validateOrderPayload({ status: 'invoiced' }, { partial: true });
    assert.deepEqual(result, { status: 'invoiced' });
  });

  it('normalizes tenant ids and rejects unsafe values', () => {
    assert.equal(normalizeTenantId(undefined, 'tenant_demo_de'), 'tenant_demo_de');
    assert.equal(normalizeTenantId('tenant_demo_de'), 'tenant_demo_de');
    assert.throws(() => normalizeTenantId('no spaces'), ValidationError);
    assert.throws(() => normalizeTenantId('x'), ValidationError);
  });
});
