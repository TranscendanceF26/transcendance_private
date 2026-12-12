// Owned by platform. CI, after `docker compose up`: opens every page of the app in Chromium, as the seeded dev user
// (DEV_AUTH), and fails on any console warning or error, uncaught exception or failed request. The pages come from the
// route registry files, so a new page is checked without touching this script. A page with parameters
// (/meals/:date/:slot) is opened through the first link to it found on the other pages.
// Usage: NODE_PATH=<dir with playwright> node infra/ci/console-check.cjs https://localhost:8443
const { readdirSync, readFileSync, existsSync } = require('node:fs');
const { join } = require('node:path');
const { chromium } = require('playwright');

const base = (process.argv[2] ?? 'https://localhost:8443').replace(/\/+$/, '');
const features = join(__dirname, '../../apps/web/src/features');

const patterns = ['/'];
for (const f of readdirSync(features)) {
  const file = join(features, f, 'routes.tsx');
  if (existsSync(file)) for (const m of readFileSync(file, 'utf8').matchAll(/path: '([^']+)'/g)) patterns.push(m[1]);
}
const fixed = patterns.filter((p) => !p.includes(':'));
const dynamic = patterns.filter((p) => p.includes(':')).map((p) => ({ pattern: p, re: new RegExp(`^${p.replace(/:[^/]+/g, '[^/?#]+')}$`) }));

async function visit(context, path, problems) {
  const page = await context.newPage();
  let open = true;
  const say = (what) => open && problems.push(`${path}: ${what}`);
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') say(`console.${m.type()}: ${m.text()}`); });
  page.on('pageerror', (e) => say(`uncaught: ${e.message}`));
  // Chrome cancels a video's first request and loads it again in ranges (net::ERR_ABORTED): normal, not a failure.
  const mediaAbort = (r) => r.resourceType() === 'media' && r.failure()?.errorText === 'net::ERR_ABORTED';
  page.on('requestfailed', (r) => { if (!mediaAbort(r)) say(`request failed: ${r.method()} ${r.url()} (${r.failure()?.errorText})`); });
  const res = await page.goto(base + path, { waitUntil: 'networkidle' });
  if (!res || !res.ok()) say(`HTTP ${res ? res.status() : 'no answer'}`);
  await page.waitForTimeout(500); // effects that run after the last request
  const links = await page.$$eval('a[href]', (as) => as.map((a) => new URL(a.href).pathname));
  open = false;
  await page.close();
  return links;
}

(async () => {
  const browser = await chromium.launch({ args: ['--ignore-certificate-errors'] }); // the stack's self-signed certificate
  const context = await browser.newContext({ ignoreHTTPSErrors: true });
  const problems = [], seen = new Set();
  for (const path of fixed) {
    const links = await visit(context, path, problems);
    seen.add(path);
    for (const d of dynamic) {
      const hit = !d.found && links.find((l) => d.re.test(l));
      if (hit) d.found = hit;
    }
  }
  for (const d of dynamic) {
    if (d.found) { await visit(context, d.found, problems); seen.add(d.found); }
    else console.log(`not opened (no link to it on the other pages): ${d.pattern}`);
  }
  await browser.close();
  console.log(`opened ${seen.size} pages: ${[...seen].join(' ')}`);
  if (problems.length) {
    console.error(problems.join('\n'));
    process.exit(1);
  }
  console.log('no console warning or error');
})().catch((e) => { console.error(e); process.exit(1); });
