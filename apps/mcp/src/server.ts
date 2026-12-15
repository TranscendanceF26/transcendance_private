// Owned by platform. The Claude connector: streamable HTTP at /mcp (stateless), behind OAuth sign-in (auth.ts).
// Tools that show something are MCP Apps (a card rendered inside Claude); see docs/mcp-apps.md.
import express from 'express';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { registerCrew } from './apps/crew.js';
import { registerGroceries } from './apps/groceries.js';
import { registerKit } from './apps/kit.js';
import { registerMealCards } from './apps/meals.js';
import { registerQuests } from './apps/quests.js';
import { registerTraining } from './apps/training.js';
import { API } from './api.js';
import { apiTokenCheck, protectedResource, requireSignIn } from './auth.js';
import { registerMeals } from './tools/meals.js';
import { registerPlan } from './tools/plan.js';
import { registerTracking } from './tools/tracking.js';

function buildServer() {
  const server = new McpServer({ name: 'stepzero', version: '0.1.0' });
  registerKit(server);
  registerQuests(server);
  registerTraining(server);
  registerMealCards(server);
  registerCrew(server);
  registerGroceries(server);
  registerMeals(server);
  registerPlan(server);
  registerTracking(server);
  return server;
}

const app = express();
app.use(express.json());

// RFC 9728 metadata, at the root and suffixed with the resource path (clients try both)
app.get(['/.well-known/oauth-protected-resource', '/.well-known/oauth-protected-resource/mcp'], (_req, res) => {
  res.json(protectedResource());
});

app.post('/mcp', requireSignIn(apiTokenCheck(API)), async (req, res) => {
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
