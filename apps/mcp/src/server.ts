// Owned by platform. The Claude connector: streamable HTTP at /mcp (stateless).
// Next (brief goal 3): OAuth 2.1 sign-in, then every tool of docs/product.md §7, each calling the API with the user's token.
import express from 'express';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';

const API = process.env.API_INTERNAL_URL ?? 'http://localhost:3000';

function buildServer() {
  const server = new McpServer({ name: 'stepzero', version: '0.0.0' });
  server.registerTool(
    'get_today_plan',
    {
      title: "Today's plan",
      description: "The user's targets (kcal, protein, steps), today's workout and today's meals.",
      inputSchema: {},
    },
    async () => {
      // Until OAuth lands, the API answers as the seeded dev user (DEV_AUTH=true).
      const res = await fetch(`${API}/api/plan/today`);
      const text = await res.text();
      return { content: [{ type: 'text', text }], isError: !res.ok };
    },
  );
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
