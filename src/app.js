import { createApp } from './create-app.js';
import { createStore } from './store/index.js';

// Hosted entry: the platform loads src/app.js as a request handler.
// Start without MONGODB_URI by using the in-memory demo store.
const store = await createStore();
const app = createApp({ store });

export default app;
export { createApp };
