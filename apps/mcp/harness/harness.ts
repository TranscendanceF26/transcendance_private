// Owned by claude (Goal 4). A local stand-in for Claude, to look at the Quest Kit cards without a public address: it
// connects to the MCP server on this machine as a signed-in user, calls one tool, and renders the card it points to in a
// sandboxed iframe through the real MCP Apps bridge. Not shipped: `pnpm --filter @stepzero/mcp harness`.
//   http://localhost:5174/?token=<a Stepzero session>&tool=get_today_plan&args={}&theme=dark&width=390
import { AppBridge, PostMessageTransport, getToolUiResourceUri } from '@modelcontextprotocol/ext-apps/app-bridge';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';

const q = new URLSearchParams(location.search);
const form = document.getElementById('bar') as HTMLFormElement;
const frame = document.getElementById('card') as HTMLIFrameElement;
const log = document.getElementById('log')!;
const say = (what: string, data: unknown) => { log.textContent += `${what}: ${typeof data === 'string' ? data : JSON.stringify(data)}\n`; };

const token = q.get('token') ?? '';
const tool = q.get('tool') ?? 'get_today_plan';
const args = JSON.parse(q.get('args') ?? '{}') as Record<string, unknown>;
const theme = q.get('theme') === 'light' ? 'light' : 'dark';
const width = q.get('width') ?? '';
(form.elements.namedItem('tool') as HTMLInputElement).value = tool;
(form.elements.namedItem('args') as HTMLInputElement).value = JSON.stringify(args);
(form.elements.namedItem('theme') as HTMLSelectElement).value = theme;
(form.elements.namedItem('width') as HTMLInputElement).value = width;
form.addEventListener('submit', (e) => {
  e.preventDefault();
  const f = new FormData(form);
  location.search = new URLSearchParams({ token, tool: String(f.get('tool')), args: String(f.get('args') || '{}'), theme: String(f.get('theme')), width: String(f.get('width')) }).toString();
});
document.body.classList.toggle('light', theme === 'light');
if (width) frame.style.width = `${width}px`;

const client = new Client({ name: 'stepzero-harness', version: '1.0.0' });
await client.connect(new StreamableHTTPClientTransport(new URL('/mcp', location.origin), { requestInit: { headers: { Authorization: `Bearer ${token}` } } }));
const tools = (await client.listTools()).tools;
const uri = getToolUiResourceUri(tools.find((t) => t.name === tool) ?? {});
if (!uri) { say('no card', `${tool} has no ui:// resource; its text result follows`); say('text', await client.callTool({ name: tool, arguments: args })); throw new Error('no card'); }
const res = await client.readResource({ uri });
const html = (res.contents[0] as { text: string }).text;

const bridge = new AppBridge(client, { name: 'stepzero-harness', version: '1.0.0' }, { openLinks: {}, serverTools: {}, logging: {}, updateModelContext: { text: {} }, message: { text: {} } }, {
  hostContext: { theme, displayMode: 'inline', availableDisplayModes: q.get('fullscreen') === '0' ? ['inline'] : ['inline', 'fullscreen'], platform: 'web' },
});
bridge.onsizechange = ({ height }) => { if (height) frame.style.height = `${height}px`; };
bridge.onmessage = async (m) => { say('sendMessage', m.content); return q.get('refuse') === 'message' ? { isError: true } : {}; };
bridge.onupdatemodelcontext = async (m) => { say('updateModelContext', m.content); return {}; };
bridge.onopenlink = async (l) => { say('openLink', l.url); return {}; };
bridge.onrequestdisplaymode = async ({ mode }) => { say('displayMode', mode); bridge.setHostContext({ theme, displayMode: mode, availableDisplayModes: ['inline', 'fullscreen'], platform: 'web' }); return { mode }; };
bridge.oninitialized = async () => {
  await bridge.sendToolInput({ arguments: args });
  const result = await client.callTool({ name: tool, arguments: args });
  say('tool text', (result.content as { text?: string }[])[0]?.text ?? '');
  await bridge.sendToolResult(result as Parameters<typeof bridge.sendToolResult>[0]);
  document.body.dataset.ready = '1';
};
frame.srcdoc = html;
await new Promise((r) => frame.addEventListener('load', r, { once: true }));
await bridge.connect(new PostMessageTransport(frame.contentWindow!, frame.contentWindow!));
