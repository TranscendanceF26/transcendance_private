// Owned by platform. The PWA plugin block is plan's (installable, today's plan offline): see src/sw.ts.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      strategies: 'injectManifest', srcDir: 'src', filename: 'sw.ts', injectRegister: false,
      // the live world's chunk (Three.js + the stage) is loaded on demand and never precached: offline, My data keeps its 2D scene
      injectManifest: { globPatterns: ['**/*.{js,css,html,svg}', 'icons/*.png'], globIgnores: ['**/stage-*.js'] },
      manifest: {
        name: 'Stepzero', short_name: 'Stepzero', description: 'Your training and meals, adjusted every night.',
        start_url: '/', scope: '/', display: 'standalone', background_color: '#0b0b0b', theme_color: '#0b0b0b',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: { importScripts: ['push-sw.js'] }
    }),
  ],
  // the workspace packages compile to CommonJS
  optimizeDeps: { include: ['@stepzero/contracts'] },
  build: { commonjsOptions: { include: [/packages\/contracts/, /node_modules/] } },
  server: { port: 5173, proxy: { '/api': { target: 'http://localhost:3000', ws: true }, '/mcp': 'http://localhost:3001' } },
});
