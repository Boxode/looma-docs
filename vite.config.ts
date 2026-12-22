import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'path';
import fs from 'node:fs';

// Edición portable (VITE_LOOMA_EDITION=portable): el código de IA/MCP se sustituye por un stub inerte.
const appVersion: string = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, './src-tauri/tauri.conf.json'), 'utf8')).version;
const portable = process.env.VITE_LOOMA_EDITION === 'portable';
const stub = path.resolve(import.meta.dirname, './src/modules/ai-assistant/portableStub.ts');

// https://vitejs.dev/config/
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  define: { __APP_VERSION__: JSON.stringify(appVersion) },
  resolve: {
    alias: [
      ...(portable
        ? [
            { find: /^@\/modules\/ai-assistant\/store\/useAiMcpStore$/, replacement: stub },
            { find: /^@\/modules\/ai-assistant\/components\/AiMcpPanel$/, replacement: stub },
            { find: /^@\/modules\/ai-assistant\/components\/CopilotGhostText$/, replacement: stub },
          ]
        : []),
      { find: '@', replacement: path.resolve(import.meta.dirname, './src') },
    ],
  },
  build: {
    // App de escritorio: los archivos se cargan desde disco, no por red; el aviso de 500 kB no aplica igual.
    chunkSizeWarningLimit: 1000,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'vendor-react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/, priority: 30 },
            { name: 'vendor-canvas-editor', test: /node_modules[\\/]@hufe921[\\/]/, priority: 25 },
            { name: 'vendor-docx', test: /node_modules[\\/](docx|docx-preview|jszip)[\\/]/, priority: 20 },
            { name: 'vendor-tauri', test: /node_modules[\\/]@tauri-apps[\\/]/, priority: 15 },
            { name: 'vendor', test: /node_modules[\\/]/, priority: 5 },
          ],
        },
      },
    },
  },
  clearScreen: false,
  server: {
    port: 5173,
    strictPort: true,
    watch: {
      ignored: ['**/src-tauri/**'],
    },
  },
});
