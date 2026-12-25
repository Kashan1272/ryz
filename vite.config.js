import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    strictPort: true,
    // IPv4 loopback: works for both http://localhost:3000 and http://127.0.0.1:3000.
    host: '127.0.0.1',
    open: '/',
    // Same-origin API in development, matching the Vercel rewrite in production.
    proxy: {
      '/api': { target: 'http://127.0.0.1:8000', changeOrigin: false },
    },
  },
});
