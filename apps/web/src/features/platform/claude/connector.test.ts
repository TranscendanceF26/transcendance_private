// Owned by platform.
import { describe, expect, it } from 'vitest';
import { claudeCodeCommand, clientConfig, connectorUrl, isLocal, status } from './connector';

describe('connector', () => {
  it('is /mcp on the app origin', () => {
    expect(connectorUrl('https://localhost:8443')).toBe('https://localhost:8443/mcp');
    expect(connectorUrl('https://stepzero.example/')).toBe('https://stepzero.example/mcp');
  });

  it('gives what to paste in Claude Code and in other clients', () => {
    expect(claudeCodeCommand('https://s.example/mcp')).toBe('claude mcp add --transport http stepzero https://s.example/mcp');
    expect(JSON.parse(clientConfig('https://s.example/mcp'))).toEqual({ mcpServers: { stepzero: { type: 'http', url: 'https://s.example/mcp' } } });
  });

  it('knows a local address', () => {
    expect(isLocal('https://localhost:8443/mcp')).toBe(true);
    expect(isLocal('https://127.0.0.1/mcp')).toBe(true);
    expect(isLocal('https://stepzero.example/mcp')).toBe(false);
  });

  it('sums up the connection', () => {
    expect(status(undefined)).toBe('Not connected yet');
    expect(status([])).toBe('Not connected yet');
    const apps = [
      { id: 'b', app: 'Claude', connectedAt: '2026-12-10T10:00:00Z', refreshedAt: null },
      { id: 'a', app: 'Claude', connectedAt: '2026-12-08T10:00:00Z', refreshedAt: null },
    ];
    expect(status(apps)).toBe('Connected · Claude, since 8 Dec');
  });
});
