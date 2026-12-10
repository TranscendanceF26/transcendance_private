// Owned by platform. The "Use with Claude" page: the real connector address, and a warning when it is only local.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ClaudePage } from '../ClaudePage';

const render = (origin: string) =>
  renderToString(
    <QueryClientProvider client={new QueryClient()}>
      <ClaudePage origin={origin} />
    </QueryClientProvider>,
  );

describe('ClaudePage', () => {
  it('shows the connector address of this Stepzero, and no placeholder', () => {
    const html = render('https://stepzero.example');
    expect(html).toContain('https://stepzero.example/mcp');
    expect(html).toContain('Add custom connector');
    expect(html).not.toContain('can&#x27;t reach Stepzero on this computer');
    expect(html).not.toContain('To build');
  });

  it('says the Claude app cannot reach a local Stepzero', () => {
    expect(render('https://localhost:8443')).toContain('can&#x27;t reach Stepzero on this computer');
  });
});
