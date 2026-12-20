import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: {
    port: 5180,
    strictPort: true,
    host: '127.0.0.1',
  },
  preview: {
    port: 5180,
    strictPort: true,
    host: '127.0.0.1',
  },
  build: {
    outDir: 'dist',
    chunkSizeWarningLimit: 12000,
    assetsInlineLimit: 2_000_000,
  },
});
