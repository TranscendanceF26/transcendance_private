// Owned by platform. The public API's documentation: the OpenAPI document as JSON, and a readable page built from it
// (no external script or stylesheet, so it works offline and leaves nothing in the browser console).
import { Controller, Get, Header } from '@nestjs/common';
import { Public } from '../../auth/public.decorator';
import { OPENAPI, operations } from './openapi';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const code = (s: string) => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>');

function example(op: ReturnType<typeof operations>[number]): string {
  const url = `https://localhost:8443/api/v1${op.path.replace('{date}', '2026-12-10')}`;
  const body = (op.requestBody as { content?: { 'application/json'?: { example?: unknown } } } | undefined)?.content?.['application/json']?.example;
  return [`curl -X ${op.method} ${url}`, '  -H "Authorization: Bearer $STEPZERO_KEY"', ...(body ? ['  -H "Content-Type: application/json"', `  -d '${JSON.stringify(body)}'`] : [])].join(' \\\n');
}

export function docsPage(): string {
  const ops = operations()
    .map((op) => {
      const params = (op.parameters ?? []).map((p) => `<li><code>${esc(p.name)}</code> (${esc(p.in)}${p.required ? ', required' : ''}): ${code(p.description)}</li>`).join('');
      return `<section id="${esc(`${op.method}-${op.path}`)}"><h2><span class="m">${op.method}</span> <code>/api/v1${esc(op.path)}</code></h2><p><b>${esc(op.summary)}.</b> ${code(op.description)}</p>${params ? `<ul>${params}</ul>` : ''}<pre>${esc(example(op))}</pre></section>`;
    })
    .join('\n');
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(OPENAPI.info.title)} documentation</title>
<style>
body{margin:0 auto;max-width:860px;padding:24px 16px 64px;background:#0b0b0b;color:#f3f3f1;font:16px/1.55 system-ui,sans-serif}
a{color:#f3f3f1}h1{font-size:2rem;margin:0 0 8px}h2{font-size:1.1rem;margin:0 0 8px}
section{border:1px solid rgb(243 243 241/.14);background:#151515;padding:16px;margin-top:12px}
code,pre{font:14px/1.5 ui-monospace,monospace}pre{background:#1e1e1e;padding:12px;overflow:auto}
.m{display:inline-block;min-width:4.5em;font-weight:700}p.mute{color:#9a9a96}
</style></head><body>
<h1>${esc(OPENAPI.info.title)} <small>v${esc(OPENAPI.info.version)}</small></h1>
<p>${code(OPENAPI.info.description)}</p>
<p class="mute">Machine-readable description: <a href="/api/v1/openapi.json">/api/v1/openapi.json</a> (OpenAPI ${esc(OPENAPI.openapi)}).</p>
${ops}
</body></html>`;
}

@Public()
@Controller()
export class ApiDocsController {
  @Get('docs')
  @Header('Content-Type', 'text/html; charset=utf-8')
  docs(): string {
    return docsPage();
  }

  @Get('v1/openapi.json')
  openapi() {
    return OPENAPI;
  }
}
