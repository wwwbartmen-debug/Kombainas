import mongoose from 'mongoose';
import { Order } from '../models.js';
import { createMemoryStore } from './memory.js';
import { createMongoStore } from './mongo.js';

export async function createStore({ mongoUri = process.env.MONGODB_URI } = {}) {
  const uri = typeof mongoUri === 'string' ? mongoUri.trim() : '';
  if (uri) {
    await mongoose.connect(uri);
    await Order.createIndexes();
    console.log('Storage: MongoDB');
    return createMongoStore();
  }

  console.log(
    'Storage: in-memory demo store (MONGODB_URI is not set). Pre-populated with tenant_demo_de orders.'
  );
  return createMemoryStore({ seedDemo: true });
}

export { createMemoryStore, createMongoStore };
