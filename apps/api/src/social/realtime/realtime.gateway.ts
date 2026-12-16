// Owned by crew. WebSocket endpoint GET /api/ws (upgrade). The `ws` server is attached to the existing HTTP server here,
// so main.ts (platform's) does not change. Clients only listen: whatever they send is ignored.
//   - auth: session cookie + Origin check (realtime.auth.ts)
//   - every 30 s: ping, drop sockets that did not answer, re-check the session every 2nd round, keep presence alive
//   - presence: first connection = online, last close = offline, friends get a "friends" hint
import { Injectable, Logger, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import { WebSocketServer } from 'ws';
import { SessionService, toCurrentUser } from '../../auth/session.service';
import { PrismaService } from '../../platform/prisma.service';
import { PresenceService } from '../friends/presence.service';
import { authenticateUpgrade, devBypassEnabled, isWsPath } from './realtime.auth';
import { RealtimeHub, type LiveSocket } from './realtime.hub';

export interface WsLike extends LiveSocket {
  on(event: 'pong' | 'message' | 'close' | 'error', cb: (...args: any[]) => void): unknown;
  ping(): void;
  terminate(): void;
}
export const CYCLE_MS = 30_000;
const MAX_INBOUND_BYTES = 1024;

@Injectable()
export class RealtimeGateway implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly log = new Logger(RealtimeGateway.name);
  private wss?: WebSocketServer;
  private server?: { on: (e: string, cb: (...a: any[]) => void) => unknown; off: (e: string, cb: (...a: any[]) => void) => unknown; listenerCount: (e: string) => number };
  private timer?: ReturnType<typeof setInterval>;
  private round = 0;
  private readonly meta = new Map<WsLike, { userId: string; token: string; alive: boolean }>();

  constructor(
    private readonly adapterHost: HttpAdapterHost, private readonly sessions: SessionService, private readonly hub: RealtimeHub,
    private readonly presence: PresenceService, private readonly prisma: PrismaService,
  ) {}

  onApplicationBootstrap() {
    if (process.env.WS_DISABLED === 'true') { this.log.log('WebSocket is off (WS_DISABLED=true)'); return; }
    this.server = this.adapterHost.httpAdapter?.getHttpServer();
    if (!this.server) { this.log.warn('WebSocket not started: no HTTP server'); return; }
    if (devBypassEnabled()) this.log.warn('DEV_AUTH is on: a WebSocket without a session is the dev user (never use this in production)');
    this.wss = new WebSocketServer({ noServer: true, maxPayload: MAX_INBOUND_BYTES });
    this.server.on('upgrade', this.onUpgrade);
    this.log.log('WebSocket ready at /api/ws');
    this.timer = setInterval(() => void this.cycle().catch((e) => this.log.warn(`cycle: ${(e as Error).message}`)), CYCLE_MS);
    this.timer.unref?.();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
    this.server?.off('upgrade', this.onUpgrade);
    for (const ws of this.meta.keys()) ws.close(1001, 'Server stopping');
    this.wss?.close();
  }

  private onUpgrade = async (req: any, socket: any, head: Buffer) => {
    if (!isWsPath(req.url)) { if ((this.server?.listenerCount('upgrade') ?? 0) <= 1) socket.destroy(); return; }
    try {
      const r = await authenticateUpgrade(req, this.sessions, undefined, devBypassEnabled() ? () => this.devUser() : undefined);
      if (!r.ok) {
        this.log.warn(`WebSocket refused (${r.status}): ${r.reason}`); // the reason only, never the cookie or the user
        socket.write(`HTTP/1.1 ${r.status} ${r.status === 401 ? 'Unauthorized' : 'Forbidden'}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
        socket.destroy();
        return;
      }
      this.wss!.handleUpgrade(req, socket, head, (ws) => void this.accept(ws as unknown as WsLike, r.user.id, r.token));
    } catch (e) {
      this.log.warn(`upgrade failed: ${(e as Error).message}`);
      socket.destroy();
    }
  };

  private async devUser() {
    const u = await this.prisma.user.findUnique({ where: { id: process.env.DEV_USER_ID! } });
    return u ? toCurrentUser(u) : null;
  }

  /** A new authenticated connection. Public so it can be tested without a network. */
  async accept(ws: WsLike, userId: string, token: string): Promise<void> {
    const m = { userId, token, alive: true };
    this.meta.set(ws, m);
    ws.on('pong', () => { m.alive = true; });
    ws.on('message', () => undefined); // clients do not talk to us
    ws.on('error', () => ws.terminate());
    ws.on('close', () => void this.dropped(ws));
    const { first } = this.hub.add(userId, ws);
    if (first) await this.cameOnline(userId);
  }

  async dropped(ws: WsLike): Promise<void> {
    const m = this.meta.get(ws);
    if (!m) return;
    this.meta.delete(ws);
    const { last } = this.hub.remove(m.userId, ws);
    if (last) await this.wentOffline(m.userId);
  }

  private async friendIds(userId: string): Promise<string[]> {
    const rows = await this.prisma.friendship.findMany({ where: { status: 'ACCEPTED', OR: [{ userLowId: userId }, { userHighId: userId }] } });
    return rows.map((r) => (r.userLowId === userId ? r.userHighId : r.userLowId));
  }
  private async cameOnline(userId: string) {
    try { await this.presence.touch(userId); this.hub.sendToUsers(await this.friendIds(userId), { t: 'friends' }); } catch (e) { this.log.warn(`presence up: ${(e as Error).message}`); }
  }
  private async wentOffline(userId: string) {
    try { await this.presence.clear(userId); this.hub.sendToUsers(await this.friendIds(userId), { t: 'friends' }); } catch (e) { this.log.warn(`presence down: ${(e as Error).message}`); }
  }

  /** Housekeeping, every 30 s. */
  async cycle(): Promise<void> {
    this.round++;
    const recheck = this.round % 2 === 0;
    for (const [ws, m] of [...this.meta]) {
      if (!m.alive) { ws.terminate(); continue; } // did not answer the last ping
      m.alive = false;
      try { ws.ping(); } catch { ws.terminate(); continue; }
      if (recheck && m.token && !(await this.sessions.validate(m.token))) ws.close(4401, 'Signed out'); // logout or password change
    }
    for (const userId of this.hub.onlineUserIds()) await this.presence.touch(userId).catch(() => undefined); // still here
  }
}