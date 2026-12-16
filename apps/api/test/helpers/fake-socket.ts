import { EventEmitter } from 'node:events';

/** A WebSocket stand-in: records what is sent, closed, pinged and terminated. */
export class FakeSocket extends EventEmitter {
  readyState = 1;
  bufferedAmount = 0;
  sent: string[] = [];
  pings = 0;
  terminated = false;
  closed: { code?: number; reason?: string } | null = null;
  send(d: string) { this.sent.push(d); }
  close(code?: number, reason?: string) { this.closed = { code, reason }; this.readyState = 3; }
  ping() { this.pings++; }
  terminate() { this.terminated = true; this.readyState = 3; }
  messages() { return this.sent.map((s) => JSON.parse(s)); }
}
