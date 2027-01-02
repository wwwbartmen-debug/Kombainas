import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { calculateOrderTotals, lineTotal, roundMoney } from '../src/money.js';
import { getDemoOrders } from '../src/demo-data.js';

describe('money and VAT rounding', () => {
  it('rounds half-up to 2 decimal places', () => {
    assert.equal(roundMoney(1.005), 1.01);
    assert.equal(roundMoney(1.004), 1);
    assert.equal(roundMoney(10), 10);
    assert.equal(roundMoney('19.999'), 20);
  });

  it('calculates line totals with quantity fractions', () => {
    assert.equal(lineTotal(1.5, 90), 135);
    assert.equal(lineTotal(2, 48), 96);
    assert.equal(lineTotal(3, 19.99), 59.97);
  });

  it('applies 19% German MwSt. and ignores client totals', () => {
    const totals = calculateOrderTotals([
      { type: 'labor', description: 'Inspektion', quantity: 1.5, unitPrice: 90, total: 1 },
      { type: 'part', description: 'Öl', quantity: 1, unitPrice: 84, total: 1 },
    ]);

    assert.equal(totals.subtotal, 219);
    assert.equal(totals.taxRate, 19);
    assert.equal(totals.taxAmount, 41.61);
    assert.equal(totals.grandTotal, 260.61);
    assert.equal(totals.currency, 'EUR');
    assert.equal(totals.items[0].total, 135);
  });

  it('matches the three German demo workshop orders', () => {
    const [weber, hartmann, rhein] = getDemoOrders();

    assert.equal(weber.orderNumber, 'DE-2026-1001');
    assert.equal(weber.subtotal, 400);
    assert.equal(weber.taxAmount, 76);
    assert.equal(weber.grandTotal, 476);

    assert.equal(hartmann.orderNumber, 'DE-2026-1002');
    assert.equal(hartmann.grandTotal, 260.61);

    assert.equal(rhein.orderNumber, 'DE-2026-1003');
    assert.equal(rhein.subtotal, 206);
    assert.equal(rhein.taxAmount, 39.14);
    assert.equal(rhein.grandTotal, 245.14);
  });
});
