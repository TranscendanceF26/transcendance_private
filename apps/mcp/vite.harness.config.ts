// Owned by claude (Goal 4). The local card harness (harness/): a dev page that plays Claude's part. /mcp goes to the MCP
// server on this machine, so the page and the server share an origin.
import { defineConfig } from 'vite';

export default defineConfig({
  root: 'harness',
  server: { port: 5174, proxy: { '/mcp': process.env.MCP_LOCAL_URL ?? 'http://localhost:3001' } },
});
