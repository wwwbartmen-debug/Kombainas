// scripts/seed-demo.mjs
import 'dotenv/config';
import mongoose from 'mongoose';
import { CURRENCY, DEMO_TENANT_ID, TAX_RATE } from '../src/constants.js';
import { seedDemoTenants } from '../src/seed.js';

async function main() {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    throw new Error('Missing MONGODB_URI environment variable');
  }

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  const result = await seedDemoTenants();
  console.log(
    `Seeded ${result.ordersPerTenant} orders for ${result.tenants.join(', ')} (${CURRENCY}, ${TAX_RATE}% VAT).`
  );
  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error('Seed failed:', err);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
