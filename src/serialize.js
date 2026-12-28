export function serializeOrder(doc) {
  if (!doc) return null;
  const raw = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  const id = String(raw._id || raw.id);
  return {
    id,
    tenantId: raw.tenantId,
    orderNumber: raw.orderNumber,
    clientName: raw.clientName,
    clientPhone: raw.clientPhone || '',
    vehicleVin: raw.vehicleVin || '',
    vehicleMake: raw.vehicleMake || '',
    vehicleModel: raw.vehicleModel || '',
    licensePlate: raw.licensePlate || '',
    status: raw.status,
    items: (raw.items || []).map((item) => ({
      type: item.type,
      description: item.description,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      total: item.total,
    })),
    subtotal: raw.subtotal,
    taxRate: raw.taxRate,
    taxAmount: raw.taxAmount,
    grandTotal: raw.grandTotal,
    currency: raw.currency,
    createdAt: raw.createdAt || null,
    updatedAt: raw.updatedAt || null,
  };
}

export function serializeBilling(doc) {
  if (!doc) return null;
  const raw = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  return {
    tenantId: raw.tenantId,
    planKey: raw.planKey,
    subscriptionStatus: raw.subscriptionStatus,
    currentPeriodEnd: raw.currentPeriodEnd || null,
    currency: raw.currency,
    stripeCustomerId: raw.stripeCustomerId || null,
    stripeSubscriptionId: raw.stripeSubscriptionId || null,
  };
}
