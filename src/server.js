import 'dotenv/config';
import { createApp } from './app.js';
import { createStore } from './store/index.js';

const port = Number(process.env.PORT) || 3000;

async function main() {
  const store = await createStore();
  const app = createApp({ store });
  app.listen(port, () => {
    console.log(`Kombainas workshop dashboard listening on http://localhost:${port}`);
  });
}

main().catch((error) => {
  console.error('Failed to start Kombainas:', error);
  process.exit(1);
});
