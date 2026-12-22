import { defineConfig } from 'vitest/config';
import path from 'path';
import fs from 'node:fs';

const appVersion: string = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, './src-tauri/tauri.conf.json'), 'utf8')).version;

export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(appVersion) },
  resolve: { alias: { '@': path.resolve(import.meta.dirname, './src') } },
  test: {
    environment: 'jsdom',
    execArgv: ['--max-old-space-size=6144'],
    include: ['tests/**/*.test.ts', 'tests/**/*.test.tsx'],
    testTimeout: 60_000,
    hookTimeout: 120_000,
    coverage: { provider: 'v8', include: ['src/modules/**/*.ts', 'src/shared/**/*.ts'], reporter: ['text-summary', 'lcov'] },
  },
});
