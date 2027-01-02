import mongoose from 'mongoose';
import { Order } from '../models.js';
import { seedDemoTenants } from '../seed.js';
import { createMemoryStore } from './memory.js';
import { createMongoStore } from './mongo.js';

const globalCache = globalThis;

export async function createStore({ mongoUri = process.env.MONGODB_URI } = {}) {
  const uri = typeof mongoUri === 'string' ? mongoUri.trim() : '';
  if (uri) {
    if (!globalCache.__kombainasMongoStore) {
      globalCache.__kombainasMongoStore = (async () => {
        if (mongoose.connection.readyState !== 1) {
          await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
        }
        await Order.createIndexes();
        await seedDemoTenants();
        console.log('Storage: MongoDB');
        return createMongoStore();
      })().catch((error) => {
        globalCache.__kombainasMongoStore = null;
        throw error;
      });
    }
    return globalCache.__kombainasMongoStore;
  }

  console.log(
    'Storage: in-memory demo store (MONGODB_URI is not set). Pre-populated with tenant_demo_de orders.'
  );
  return createMemoryStore({ seedDemo: true });
}

export { createMemoryStore, createMongoStore };
