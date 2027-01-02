import express from 'express';
import { createApp } from './create-app.js';
import { createStore } from './store/index.js';

if (typeof express !== 'function') {
  throw new Error('Express failed to load');
}

// Hosted entry: the platform loads src/app.js as a request handler.
// Start without MONGODB_URI by using the in-memory demo store.
const store = await createStore();
const app = createApp({ store });

export default app;
export { createApp };
