import 'dotenv/config';
import { pathToFileURL } from 'node:url';
import express from 'express';
import app from './app.js';

if (typeof express !== 'function') {
  throw new Error('Express failed to load');
}

const port = Number(process.env.PORT) || 3000;
const host = process.env.HOST || '0.0.0.0';

export default app;

async function main() {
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
