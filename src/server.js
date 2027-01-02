import 'dotenv/config';
import { pathToFileURL } from 'node:url';
import { createApp } from './app.js';
import { createStore } from './store/index.js';

const port = Number(process.env.PORT) || 3000;
const host = process.env.HOST || '0.0.0.0';

export async function createProductionApp() {
  const store = await createStore();
  return createApp({ store });
}

async function main() {
  const app = await createProductionApp();
  app.listen(port, host, () => {
    console.log(`Kombainas workshop dashboard listening on http://${host}:${port}`);
  });
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectRun) {
  main().catch((error) => {
    console.error('Failed to start Kombainas:', error);
    process.exit(1);
  });
}
