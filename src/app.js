import express from 'express';
import { createApp } from './create-app.js';
import { createStore } from './store/index.js';

if (typeof express !== 'function') {
  throw new Error('Express failed to load');
}

// Hosted entry: the platform loads src/app.js as a request handler.
// Connect lazily so the dashboard page can render even if MongoDB is slow.
let storePromise;
function getStore() {
  storePromise ??= createStore();
  return storePromise;
}

const app = createApp({ getStore });

export default app;
export { createApp };
