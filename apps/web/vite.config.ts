// Owned by platform.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // the workspace packages compile to CommonJS
  optimizeDeps: { include: ['@stepzero/contracts'] },
  build: { commonjsOptions: { include: [/packages\/contracts/, /node_modules/] } },
  server: { port: 5173, proxy: { '/api': 'http://localhost:3000', '/mcp': 'http://localhost:3001' } },
});
