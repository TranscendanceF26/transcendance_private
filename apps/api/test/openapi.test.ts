// Owned by platform. The public API's documentation can't drift from the code: the OpenAPI document lists exactly
// PublicApiController's routes, and /api/docs shows every one of them.
import { RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { describe, expect, it } from 'vitest';
import { docsPage } from '../src/platform/public-api/docs.controller';
import { documentedRoutes, OPENAPI, operations } from '../src/platform/public-api/openapi';
import { PublicApiController } from '../src/platform/public-api/v1.controller';

function controllerRoutes(): string[] {
  const proto = PublicApiController.prototype as unknown as Record<string, object>;
  return Object.getOwnPropertyNames(proto)
    .filter((n) => n !== 'constructor')
    .map((n) => {
      const fn = proto[n]!, path = Reflect.getMetadata(PATH_METADATA, fn) as string, method = Reflect.getMetadata(METHOD_METADATA, fn) as RequestMethod;
      return `${RequestMethod[method]} /${path.replace(/:(\w+)/g, '{$1}')}`;
    });
}

describe('OpenAPI document', () => {
  it('lists exactly the routes of /api/v1', () => {
    expect(documentedRoutes().sort()).toEqual(controllerRoutes().sort());
  });

  it('has at least 5 endpoints, with reads and writes', () => {
    const methods = new Set(documentedRoutes().map((r) => r.split(' ')[0]));
    expect(documentedRoutes().length).toBeGreaterThanOrEqual(5);
    for (const m of ['GET', 'POST', 'PUT', 'DELETE']) expect(methods).toContain(m);
  });

  it('documents the key, the rate limit and the errors on every operation', () => {
    expect(Object.keys(OPENAPI.components.securitySchemes)).toEqual(['bearer', 'apiKeyHeader']);
    for (const op of operations()) {
      const responses = (OPENAPI.paths as Record<string, Record<string, { responses: Record<string, unknown> }>>)[op.path]![op.method.toLowerCase()]!.responses;
      expect(Object.keys(responses), `${op.method} ${op.path}`).toEqual(expect.arrayContaining(['401', '429']));
    }
  });
});

describe('/api/docs', () => {
  it('shows every operation with a curl example, and escapes the text', () => {
    const html = docsPage();
    for (const op of operations()) expect(html).toContain(`<code>/api/v1${op.path}</code>`);
    expect(html).toContain('curl -X PUT https://localhost:8443/api/v1/steps/2026-12-10');
    expect(html).not.toMatch(/<script/i);
    expect(html).toContain('&#39;'); // the apostrophes of the descriptions
  });
});
