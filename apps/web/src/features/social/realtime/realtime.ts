// Owned by crew. One WebSocket for the whole app, shared by everything that asks for it (reference-counted).
// Reconnects by itself (backoff) and at once when the tab comes back. The queries keep polling on their own: a hint only
// refreshes them sooner, so nothing depends on the socket alone.
import { backoffDelay, parseMessage, shouldReconnect, shouldRetry, socketUrl, type LiveMessage } from './realtime-logic';

type Handler = (m: LiveMessage) => void;
const handlers = new Set<Handler>();
let refs = 0;
let socket: WebSocket | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
let attempt = 0;
let failures = 0; // failed tries in a row
let everConnected = false;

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
    if (reconnect) handlers.forEach((h) => h({ t: 'resync' })); // we may have missed hints while away
  };
  ws.onmessage = (e) => { const m = parseMessage(e.data); if (m) handlers.forEach((h) => h(m)); };
  ws.onerror = () => ws.close();
  ws.onclose = (e) => {
    if (socket !== ws) return; // a socket released earlier (StrictMode mounts, cleans up, mounts): leave the current one alone
    socket = null;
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
    }
  };
}
