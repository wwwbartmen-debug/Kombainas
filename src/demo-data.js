import { CURRENCY, DEMO_TENANT_ID, TAX_RATE } from './constants.js';
import { calculateOrderTotals } from './money.js';

export function buildDemoOrder({
  orderNumber,
  clientName,
  clientPhone,
  vehicleVin,
  licensePlate,
  status,
  items,
  vehicle = {},
  tenantId = DEMO_TENANT_ID,
}) {
  const totals = calculateOrderTotals(items, TAX_RATE);
  return {
    tenantId,
    orderNumber,
    clientName,
    clientPhone,
    vehicleVin,
    vehicleMake: vehicle.make,
    vehicleModel: vehicle.model,
    licensePlate,
    status,
    ...totals,
  };
}

export function getDemoBilling(tenantId = DEMO_TENANT_ID) {
  return {
    tenantId,
    stripeCustomerId: 'cus_demo_de_001',
    stripeSubscriptionId: 'sub_demo_de_001',
    planKey: 'pro',
    subscriptionStatus: 'active',
    currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    currency: CURRENCY,
  };
}

export function getDemoOrders(tenantId = DEMO_TENANT_ID) {
  return [
    buildDemoOrder({
      tenantId,
      orderNumber: 'DE-2026-1001',
      clientName: 'Autohaus Weber GmbH',
      clientPhone: '+49 30 5550192',
      vehicleVin: 'WVWZZZ3CZWE123456',
      licensePlate: 'B-KW 4021',
      status: 'in_progress',
      items: [
        { type: 'labor', description: 'Bremsanlage Diagnose & Service', quantity: 2, unitPrice: 95 },
        { type: 'part', description: 'Bremsscheiben Satz vorne (SKU: BR-901)', quantity: 1, unitPrice: 210 },
      ],
      vehicle: { make: 'Volkswagen', model: 'Passat' },
    }),
    buildDemoOrder({
      tenantId,
      orderNumber: 'DE-2026-1002',
      clientName: 'Lukas Hartmann',
      clientPhone: '+49 89 5550448',
      vehicleVin: 'WBA5A5C50FD789012',
      licensePlate: 'M-LH 884',
      status: 'completed',
      items: [
        { type: 'labor', description: 'Inspektion & Ölwechsel', quantity: 1.5, unitPrice: 90 },
        { type: 'part', description: 'Motoröl 5W-30 5L + Filter', quantity: 1, unitPrice: 84 },
      ],
      vehicle: { make: 'BMW', model: '5er' },
    }),
    buildDemoOrder({
      tenantId,
      orderNumber: 'DE-2026-1003',
      clientName: 'Kurier Rhein Logistik',
      clientPhone: '+49 211 5550731',
      vehicleVin: 'WF0XXXGCDX1234567',
      licensePlate: 'D-RL 119',
      status: 'pending',
      items: [
        { type: 'labor', description: 'Fahrwerk Vermessung', quantity: 1, unitPrice: 110 },
        { type: 'part', description: 'Spurstangenkopf links/rechts', quantity: 2, unitPrice: 48 },
      ],
      vehicle: { make: 'Ford', model: 'Transit' },
    }),
  ];
}
