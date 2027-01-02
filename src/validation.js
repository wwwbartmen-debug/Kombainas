import { ITEM_TYPES, ORDER_STATUSES } from './constants.js';

export class ValidationError extends Error {
  constructor(message, details = []) {
    super(message);
    this.name = 'ValidationError';
    this.status = 400;
    this.details = details;
  }
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function asOptionalString(value) {
  if (value === undefined || value === null) return undefined;
  const trimmed = String(value).trim();
  return trimmed.length ? trimmed : undefined;
}

export function validateOrderPayload(payload, { partial = false } = {}) {
  const errors = [];
  const data = payload && typeof payload === 'object' ? payload : {};

  if (!partial || data.clientName !== undefined) {
    if (!isNonEmptyString(data.clientName)) {
      errors.push('clientName is required');
    }
  }

  if (!partial || data.status !== undefined) {
    if (data.status !== undefined && !ORDER_STATUSES.includes(data.status)) {
      errors.push(`status must be one of: ${ORDER_STATUSES.join(', ')}`);
    }
  }

  if (!partial || data.items !== undefined) {
    if (!Array.isArray(data.items) || data.items.length === 0) {
      errors.push('items must be a non-empty array');
    } else if (data.items.length > 50) {
      errors.push('items cannot contain more than 50 lines');
    } else {
      data.items.forEach((item, index) => {
        if (!item || typeof item !== 'object') {
          errors.push(`items[${index}] must be an object`);
          return;
        }
        if (!ITEM_TYPES.includes(item.type)) {
          errors.push(`items[${index}].type must be labor or part`);
        }
        if (!isNonEmptyString(item.description)) {
          errors.push(`items[${index}].description is required`);
        }
        const quantity = Number(item.quantity);
        if (!Number.isFinite(quantity) || quantity <= 0) {
          errors.push(`items[${index}].quantity must be a number greater than 0`);
        }
        const unitPrice = Number(item.unitPrice);
        if (!Number.isFinite(unitPrice) || unitPrice < 0) {
          errors.push(`items[${index}].unitPrice must be a number greater than or equal to 0`);
        }
      });
    }
  }

  if (data.orderNumber !== undefined && data.orderNumber !== null && data.orderNumber !== '') {
    if (!isNonEmptyString(data.orderNumber)) {
      errors.push('orderNumber must be a non-empty string');
    }
  }

  if (errors.length) {
    throw new ValidationError('Invalid order payload', errors);
  }

  const normalized = {};

  if (data.orderNumber !== undefined) normalized.orderNumber = asOptionalString(data.orderNumber);
  if (data.clientName !== undefined) normalized.clientName = String(data.clientName).trim();
  if (data.clientPhone !== undefined) normalized.clientPhone = asOptionalString(data.clientPhone);
  if (data.vehicleVin !== undefined) normalized.vehicleVin = asOptionalString(data.vehicleVin);
  if (data.vehicleMake !== undefined) normalized.vehicleMake = asOptionalString(data.vehicleMake);
  if (data.vehicleModel !== undefined) normalized.vehicleModel = asOptionalString(data.vehicleModel);
  if (data.licensePlate !== undefined) normalized.licensePlate = asOptionalString(data.licensePlate);
  if (data.status !== undefined) normalized.status = data.status;
  if (data.items !== undefined) {
    normalized.items = data.items.map((item) => ({
      type: item.type,
      description: String(item.description).trim(),
      quantity: Number(item.quantity),
      unitPrice: Number(item.unitPrice),
    }));
  }

  if (!partial) {
    if (!normalized.status) normalized.status = 'pending';
  }

  return normalized;
}

export function validateStatus(status) {
  if (!ORDER_STATUSES.includes(status)) {
    throw new ValidationError('Invalid order status', [
      `status must be one of: ${ORDER_STATUSES.join(', ')}`,
    ]);
  }
  return status;
}

export function normalizeTenantId(value, fallback) {
  const tenantId = String(value || fallback || '').trim();
  if (!tenantId) {
    throw new ValidationError('X-Tenant-Id is required');
  }
  if (!/^[a-zA-Z0-9_-]{3,64}$/.test(tenantId)) {
    throw new ValidationError('X-Tenant-Id must be 3-64 characters of letters, numbers, _ or -');
  }
  return tenantId;
}
