// Specs de campanha: rodam contra o emulador do Firebase (npm run test:campanha).
import { defineConfig } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const AQUI = dirname(fileURLToPath(import.meta.url));
const NOVO = resolve(AQUI, '..', '..', '..');

export default defineConfig({
  testDir: '.',
  testMatch: 'campanha-*.spec.mjs',
  timeout: 90_000,
  expect: { timeout: 15_000 },
  // Os specs compartilham o mesmo emulador: um por vez.
  workers: 1,
  reporter: 'line',
  use: {
    viewport: { width: 390, height: 844 },
    trace: 'retain-on-failure',
    serviceWorkers: 'block',
  },
  webServer: [{
    command: `node ../servidor.mjs "${NOVO.replace(/\\/g, '/')}" 8803`,
    url: 'http://127.0.0.1:8803/site/',
    reuseExistingServer: false,
    timeout: 20_000,
  }],
});
