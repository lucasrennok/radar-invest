import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  base: '/', // o Electron serve o build por app://radar
  build: { outDir: 'dist', emptyOutDir: true, sourcemap: false, target: 'chrome140', chunkSizeWarningLimit: 1500 },
  server: { port: 5173, strictPort: true },
  test: { environment: 'jsdom' },
} as Parameters<typeof defineConfig>[0]);
