// Owned by platform. Builds each MCP App view (views/*.html) into ONE self-contained HTML file:
// Claude renders it in a sandboxed iframe, so scripts, styles and the logo must be inlined.
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

export default defineConfig({
  root: 'views',
  plugins: [viteSingleFile()],
  build: { outDir: '../dist/views', emptyOutDir: true, rollupOptions: { input: { today: 'views/today.html' } } },
});
