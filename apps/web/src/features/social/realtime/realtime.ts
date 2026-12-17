// Owned by crew. One WebSocket for the whole app, shared by everything that asks for it (reference-counted).
// Reconnects by itself (backoff), reconnects at once when the tab comes back, and tells the app when it is connected
// so that polling can pause. While it is disconnected the app keeps polling: nothing depends on the socket alone.
import { useSyncExternalStore } from 'react';
import { backoffDelay, parseMessage, shouldReconnect, shouldRetry, socketUrl, type LiveMessage } from './realtime-logic';

type Handler = (m: LiveMessage) => void;
const handlers = new Set<Handler>();
const statusListeners = new Set<() => void>();
let refs = 0;
let socket: WebSocket | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
let attempt = 0;
let failures = 0; // failed tries in a row
let connected = false;
let everConnected = false;

function setConnected(v: boolean) {
  if (connected === v) return;
  connected = v;
  statusListeners.forEach((l) => l());
}

function open() {
  if (typeof WebSocket === 'undefined' || socket) return;
  const ws = new WebSocket(socketUrl(window.location));
  socket = ws;
  let connectedThisTry = false;
  ws.onopen = () => {
    connectedThisTry = true;
    const reconnect = everConnected;
    everConnected = true;
    attempt = 0;
    failures = 0;
    setConnected(true);
    if (reconnect) handlers.forEach((h) => h({ t: 'resync' })); // we may have missed hints while away
  };
  ws.onmessage = (e) => { const m = parseMessage(e.data); if (m) handlers.forEach((h) => h(m)); };
  ws.onerror = () => ws.close();
  ws.onclose = (e) => {
    if (socket !== ws) return; // a socket released earlier (StrictMode mounts, cleans up, mounts): leave the current one alone
    socket = null;
    setConnected(false);
    if (!connectedThisTry) failures++;
    if (refs > 0 && shouldReconnect(e.code) && shouldRetry(failures)) timer = setTimeout(open, backoffDelay(attempt++));
  };
}

function onVisible() {
  if (document.visibilityState !== 'visible' || refs === 0 || socket) return;
  clearTimeout(timer);
  attempt = 0;
  failures = 0; // coming back to the tab is a fresh start
  open();
}

/** Start listening. Call the returned function to stop. The first caller opens the socket, the last one closes it. */
export function acquireRealtime(handler: Handler): () => void {
  handlers.add(handler);
  if (++refs === 1) {
    document.addEventListener('visibilitychange', onVisible);
    open();
  }
  let released = false;
  return () => {
    if (released) return;
    released = true;
    handlers.delete(handler);
    if (--refs === 0) {
      document.removeEventListener('visibilitychange', onVisible);
      clearTimeout(timer);
      everConnected = false;
      attempt = 0;
      failures = 0;
      socket?.close(1000, 'Done');
      socket = null;
      setConnected(false);
    }
  };
}

const subscribe = (l: () => void) => { statusListeners.add(l); return () => { statusListeners.delete(l); }; };
export const useRealtimeConnected = () => useSyncExternalStore(subscribe, () => connected, () => false);

/** refetchInterval for a live query: no polling while the socket is connected, `ms` while it is not. */
export const usePollingInterval = (ms: number): number | false => (useRealtimeConnected() ? false : ms);
