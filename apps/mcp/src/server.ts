// Owned by platform. The Claude connector: streamable HTTP at /mcp (stateless).
// Tools that show something are MCP Apps (a card rendered inside Claude); see docs/mcp-apps.md.
// Next (brief goal 3): OAuth 2.1 sign-in, then every tool of docs/product.md §7, each calling the API with the user's token.
import express from 'express';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { registerToday } from './apps/today.js';
import { registerMeals } from './tools/meals.js';
import { registerPlan } from './tools/plan.js';
import { registerTracking } from './tools/tracking.js';

function buildServer() {
  const server = new McpServer({ name: 'stepzero', version: '0.1.0' });
  registerToday(server);
  registerMeals(server);
  registerPlan(server);
  registerTracking(server);
  return server;
}

const app = express();
app.use(express.json());

app.post('/mcp', async (req, res) => {
  const server = buildServer();
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
  res.on('close', () => {
    void transport.close();
    void server.close();
  });
  await server.connect(transport);
  await transport.handleRequest(req, res, req.body);
});
// Stateless server: no SSE stream or session to end.
app.all('/mcp', (_req, res) => {
  res.status(405).json({ jsonrpc: '2.0', error: { code: -32000, message: 'Method not allowed.' }, id: null });
});
app.get('/health', (_req, res) => {
  res.json({ ok: true });
});

const port = Number(process.env.PORT ?? 3001);
app.listen(port, '0.0.0.0', () => console.log(`mcp listening on :${port}/mcp`));
