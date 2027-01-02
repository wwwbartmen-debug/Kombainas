import { CURRENCY, TAX_RATE } from './constants.js';

/**
 * Round a monetary value to 2 decimal places using half-up rounding
 * that is stable against binary floating-point noise.
 */
export function roundMoney(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

export function lineTotal(quantity, unitPrice) {
  return roundMoney(Number(quantity) * Number(unitPrice));
}

/**
 * Recalculate item totals, subtotal, 19% MwSt. and grand total.
 * Client-supplied totals are ignored.
 */
export function calculateOrderTotals(items, taxRate = TAX_RATE) {
  const normalizedItems = (items || []).map((item) => {
    const quantity = Number(item.quantity);
    const unitPrice = Number(item.unitPrice);
    return {
      type: item.type,
      description: String(item.description || '').trim(),
      quantity,
      unitPrice: roundMoney(unitPrice),
      total: lineTotal(quantity, unitPrice),
    };
  });

  const subtotal = roundMoney(normalizedItems.reduce((sum, item) => sum + item.total, 0));
  const taxAmount = roundMoney((subtotal * Number(taxRate)) / 100);
  const grandTotal = roundMoney(subtotal + taxAmount);

  return {
    items: normalizedItems,
    subtotal,
    taxRate: Number(taxRate),
    taxAmount,
    grandTotal,
    currency: CURRENCY,
  };
}

export function formatEur(value) {
  return new Intl.NumberFormat('de-DE', {
    style: 'currency',
    currency: CURRENCY,
  }).format(Number(value) || 0);
}
