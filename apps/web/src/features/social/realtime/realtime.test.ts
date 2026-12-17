import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// A browser-like WebSocket: close() on a socket that is still connecting fires error then close in a later task, as Chrome does.
class FakeWebSocket {
  static all: FakeWebSocket[] = [];
  readyState = 0;
  onopen: ((e: object) => void) | null = null;
  onmessage: ((e: { data: unknown }) => void) | null = null;
  onerror: ((e: object) => void) | null = null;
  onclose: ((e: { code: number }) => void) | null = null;
  constructor(readonly url: string) { FakeWebSocket.all.push(this); }
  close(code = 1000) {
    if (this.readyState >= 2) return;
    const wasConnecting = this.readyState === 0;
    this.readyState = 2;
    setTimeout(() => {
      this.readyState = 3;
      if (wasConnecting) this.onerror?.({});
      this.onclose?.({ code: wasConnecting ? 1006 : code });
    }, 0);
  }
  /** The server accepts the handshake. */
  accept() { if (this.readyState === 0) { this.readyState = 1; this.onopen?.({}); } }
  /** The server closes an open socket with this code. */
  closedByServer(code: number) { this.readyState = 3; this.onclose?.({ code }); }
}

const sockets = () => FakeWebSocket.all;
const openSockets = () => FakeWebSocket.all.filter((s) => s.readyState === 1).length;
const acceptAll = () => FakeWebSocket.all.forEach((s) => s.accept());
let visibility: { state: string; listener?: () => void };

async function load() {
  vi.resetModules();
  return import('./realtime');
}

beforeEach(() => {
  vi.useFakeTimers();
  FakeWebSocket.all = [];
  visibility = { state: 'visible' };
  vi.stubGlobal('WebSocket', FakeWebSocket);
  vi.stubGlobal('window', { location: { protocol: 'https:', host: 'localhost:8443' } });
  vi.stubGlobal('document', {
    get visibilityState() { return visibility.state; },
    addEventListener: (_: string, l: () => void) => { visibility.listener = l; },
    removeEventListener: () => { visibility.listener = undefined; },
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('acquireRealtime', () => {
  it('under StrictMode (mount, clean up, mount) keeps one open socket, and none after the last consumer leaves', async () => {
    const { acquireRealtime } = await load();
    const release1 = acquireRealtime(() => {});
    release1();
    const release2 = acquireRealtime(() => {});
    await vi.advanceTimersByTimeAsync(5); // the first socket's error and close events arrive now
    acceptAll();
    await vi.advanceTimersByTimeAsync(60_000); // long after any reconnect delay
    acceptAll();
    expect(openSockets()).toBe(1);
    expect(sockets()).toHaveLength(2);

    release2();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(openSockets()).toBe(0);
    expect(sockets()).toHaveLength(2);
  });

  it('reconnects after the connection drops', async () => {
    const { acquireRealtime } = await load();
    acquireRealtime(() => {});
    acceptAll();
    sockets()[0]!.closedByServer(1006);
    await vi.advanceTimersByTimeAsync(1_200); // first retry: 1 s ± 20 %
    expect(sockets()).toHaveLength(2);
  });

  it('does not reconnect when the server evicts the socket for too many connections (4429), until the tab comes back', async () => {
    const { acquireRealtime } = await load();
    acquireRealtime(() => {});
    acceptAll();
    sockets()[0]!.closedByServer(4429);
    await vi.advanceTimersByTimeAsync(10 * 60_000);
    expect(sockets()).toHaveLength(1); // no eviction loop between tabs: this one keeps polling

    visibility.state = 'hidden';
    visibility.listener?.();
    visibility.state = 'visible';
    visibility.listener?.();
    expect(sockets()).toHaveLength(2);
  });
});
