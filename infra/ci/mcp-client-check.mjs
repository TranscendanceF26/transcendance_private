// Owned by platform. CI, after `docker compose up`: what Claude does when someone adds the Stepzero connector, with the
// official MCP TypeScript SDK client: /mcp answers 401, the client discovers the authorization server, registers itself
// (dynamic client registration), sends the person to sign in with PKCE, trades the code for a token, then uses the tools
// as that person: today's plan, next week's meals planned with shop products, and the shopping list for that week.
// The person's part (sign up, onboarding, "Allow") is done with the app's own endpoints, as a browser would.
// Usage: ESM finds packages next to the script, so copy it into a folder whose node_modules has @modelcontextprotocol/sdk:
//   NODE_EXTRA_CA_CERTS=cert.pem node <that folder>/mcp-client-check.mjs https://localhost:8443
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { UnauthorizedError } from '@modelcontextprotocol/sdk/client/auth.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';

const base = (process.argv[2] ?? 'https://localhost:8443').replace(/\/+$/, '');
const mcpUrl = new URL(`${base}/mcp`);
const redirect = 'http://localhost:9999/callback';
const fail = (why) => { console.error(`FAIL: ${why}`); process.exit(1); };
const ok = (what) => console.log(`ok: ${what}`);

// What an MCP client keeps between steps (Claude keeps the same per connector).
const store = {};
const provider = {
  get redirectUrl() { return redirect; },
  get clientMetadata() {
    return { client_name: 'CI, MCP SDK client', redirect_uris: [redirect], grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'], token_endpoint_auth_method: 'none' };
  },
  clientInformation: () => store.client,
  saveClientInformation: (c) => { store.client = c; },
  tokens: () => store.tokens,
  saveTokens: (t) => { store.tokens = t; },
  redirectToAuthorization: (url) => { store.authUrl = url; },
  saveCodeVerifier: (v) => { store.verifier = v; },
  codeVerifier: () => store.verifier,
};

// 1. Claude connects: refused, it registers and prepares the sign-in.
try {
  await new Client({ name: 'ci', version: '0' }).connect(new StreamableHTTPClientTransport(mcpUrl, { authProvider: provider }));
  fail('/mcp accepted a client that never signed in');
} catch (e) {
  if (!(e instanceof UnauthorizedError)) throw e;
}
if (!store.client?.client_id || !store.authUrl) fail('no client registration or no sign-in URL after the 401');
ok(`registered as ${store.client.client_id}, sign-in at ${store.authUrl.origin}${store.authUrl.pathname}`);

// 2. The person, in their browser: an account with a plan, then "Allow" on the consent page.
let cookie = '';
async function app(path, init = {}) {
  const res = await fetch(`${base}${path}`, { redirect: 'manual', ...init, headers: { ...(cookie ? { Cookie: cookie } : {}), ...init.headers } });
  const set = res.headers.getSetCookie().find((c) => c.startsWith('sz_session='));
  if (set) cookie = set.split(';')[0];
  return res;
}
const json = { 'Content-Type': 'application/json' };
const signup = await app('/api/auth/signup', { method: 'POST', headers: json, body: JSON.stringify({ email: `sdk-${Date.now()}@example.com`, password: `ci-${crypto.randomUUID()}`, acceptTerms: true }) });
if (!signup.ok || !cookie) fail(`sign up answered ${signup.status}`);
const onboarding = await app('/api/plan/onboarding', { method: 'POST', headers: json, body: JSON.stringify({
  // the profile of plan's own test of this week (apps/api/test/plan.db.test.ts), so the same products fit
  sex: 'f', birthYear: 1995, heightCm: 168, weightKg: 70, job: 'stand', goal: 'lose', usualSteps: 6000, diet: 'vegetarian',
  allergens: ['Gluten'], dislikes: ['tofu'], maxMinutes: 30, mealsPerDay: 3, weeklyBudgetEur: 90, store: null, trainingDays: [0, 2, 4],
}) });
if (!onboarding.ok) fail(`onboarding answered ${onboarding.status}: ${await onboarding.text()}`);
const consent = await app(`${store.authUrl.pathname}${store.authUrl.search}`);
if (!(await consent.text()).includes('value="allow"')) fail('the consent page has no Allow button');
const form = new URLSearchParams(store.authUrl.searchParams);
form.set('decision', 'allow');
const allowed = await app('/api/oauth/authorize', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Origin: base }, body: form });
const back = new URL(allowed.headers.get('location') ?? 'about:blank');
const code = back.searchParams.get('code');
if (allowed.status !== 302 || `${back.origin}${back.pathname}` !== redirect || !code) fail(`Allow did not come back with a code (${allowed.status} ${back})`);
ok('the person allowed access');

// 3. Claude finishes the sign-in (code + PKCE verifier) and reconnects with the token.
await new StreamableHTTPClientTransport(mcpUrl, { authProvider: provider }).finishAuth(code);
if (!store.tokens?.access_token || !store.tokens.refresh_token) fail('no access or refresh token');
const client = new Client({ name: 'ci', version: '0' });
await client.connect(new StreamableHTTPClientTransport(mcpUrl, { authProvider: provider }));
const tools = (await client.listTools()).tools.map((t) => t.name);
if (tools.length < 16) fail(`only ${tools.length} tools: ${tools.join(', ')}`);
ok(`signed in; ${tools.length} tools`);

const text = (r) => r.content.filter((c) => c.type === 'text').map((c) => c.text).join('\n');
async function call(name, args = {}) {
  const r = await client.callTool({ name, arguments: args });
  if (r.isError) fail(`${name}: ${text(r)}`);
  return text(r);
}

// 4. "What's my workout today?"
if (!(await call('get_today_plan')).includes('Targets')) fail("get_today_plan did not give today's targets");
ok("today's plan, as this person");

// 5. "Plan my meals for next week": the brief, then the week with shop products (as from the Carrefour connector;
// the products and recipes of plan's test, with the label nutrition of the one product the seed catalog doesn't have).
const d = new Date();
d.setUTCDate(d.getUTCDate() + ((8 - d.getUTCDay()) % 7 || 7));
const weekStart = d.toISOString().slice(0, 10);
const brief = JSON.parse(await call('get_meal_brief', { weekStart }));
if (brief.meals?.length !== 3) fail(`the brief has ${brief.meals?.length} meals a day, expected 3`);
const P = {
  lentils: { ean: '3560071456702', name: "Lentilles Vertes CARREFOUR CLASSIC'", packaging: 'le paquet de 500g', priceEur: 1.75, animal: null, nutrition: { kcal: 330, proteinG: 24, fatG: 1.5, carbsG: 48, fibreG: 11 } },
  rice: { ean: '3560070837984', name: 'Riz Basmati Long CARREFOUR EXTRA', packaging: '1 kg e', priceEur: 2.75, animal: null },
  spinach: { ean: '3560070122257', name: "Epinards hachés CARREFOUR CLASSIC'", packaging: "le sachet d'1Kg", priceEur: 1.39, animal: null },
  coconut: { ean: '3560071574963', name: 'Lait de coco CARREFOUR', packaging: 'la brique de 200 ml', priceEur: 0.89, animal: null },
  skyr: { ean: '3033492056603', name: 'Skyr Nature DANONE', packaging: 'le pot de 825g', priceEur: 5.39, animal: 'dairy', allergens: ['Milk'] },
  berries: { ean: '3560071449018', name: "Fruits Rouges CARREFOUR CLASSIC'", packaging: 'le sachet de 500g', priceEur: 3.89, animal: null },
  muesli: { ean: '3421557502446', name: 'Muesli Croustillant Avoine et Amande Sans Gluten Bio', packaging: 'le paquet de 500g', priceEur: 5.19, animal: null, allergens: ['Nuts'], nutrition: { kcal: 450, proteinG: 10, fatG: 18, carbsG: 58, fibreG: 7 } },
  halloumi: { ean: '5202877000786', name: 'Halloumi AOP SIMOS', packaging: 'la barquette de 250g', priceEur: 4.75, animal: 'dairy', allergens: ['Milk'] },
  potatoes: { ean: '3523680497290', name: 'Pommes de terre SIMPL', packaging: "le filet d'1Kg", priceEur: 0.99, animal: null },
  courgette: { ean: '3523680490581', name: 'Courgette SIMPL', packaging: "le filet d'1Kg", priceEur: 2.59, animal: null },
  oil: { ean: '3560070854998', name: "Huile d'Olive Vierge Extra CARREFOUR EXTRA", packaging: "la bouteille d'1L", priceEur: 8.69, animal: null, pantry: true },
};
const recipes = [
  { key: 'dal', name: 'Green lentil dal', minutes: 30, steps: ['Simmer the lentils 25 minutes.', 'Cook the rice.', 'Stir in the spinach and coconut milk.'],
    items: [{ ean: P.lentils.ean, grams: 80, role: 'protein' }, { ean: P.rice.ean, grams: 70, role: 'carb' }, { ean: P.spinach.ean, grams: 150, role: 'fixed' }, { ean: P.coconut.ean, grams: 50, role: 'fixed' }] },
  { key: 'skyr', name: 'Skyr, berries and muesli', minutes: 5, steps: ['Top the skyr with the berries and muesli.'],
    items: [{ ean: P.skyr.ean, grams: 200, role: 'protein' }, { ean: P.muesli.ean, grams: 40, role: 'carb' }, { ean: P.berries.ean, grams: 100, role: 'fixed' }] },
  { key: 'tray', name: 'Halloumi traybake', minutes: 30, steps: ['Roast the potatoes 30 minutes.', 'Add the courgette and halloumi for the last 12 minutes.'],
    items: [{ ean: P.halloumi.ean, grams: 100, role: 'protein' }, { ean: P.potatoes.ean, grams: 250, role: 'carb' }, { ean: P.courgette.ean, grams: 200, role: 'fixed' }, { ean: P.oil.ean, grams: 8, role: 'fixed' }] },
];
const plan = JSON.parse(await call('set_week_meal_plan', {
  weekStart, recipes,
  products: Object.values(P).map((p) => ({ allergens: [], pantry: false, ...p })),
  days: Array.from({ length: 7 }, (_, i) => ({ breakfast: 'skyr', lunch: 'dal', dinner: i % 2 ? 'dal' : 'tray' })),
}));
if (!plan.saved) fail(`the week was not saved: ${plan.refused} ${JSON.stringify(plan.problems)}`);
ok(`next week (${weekStart}) planned: ${plan.meals.length} meals, basket €${plan.basketEur}`);

// 6. "What do I buy?"
const list = JSON.parse(await call('get_shopping_list', { weekStart }));
if (!(list.items?.length > 3)) fail('the shopping list is empty');
ok(`shopping list: ${list.items.length} products, €${list.totalEur}`);

// 7. A token that isn't one gets 401, like a revoked connection.
const res = await fetch(mcpUrl, { method: 'POST', headers: { Authorization: 'Bearer not-a-token', 'Content-Type': 'application/json' }, body: '{}' });
if (res.status !== 401) fail(`a bad token got ${res.status}`);
ok('a bad token is refused');
await client.close();
