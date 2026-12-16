// Owned by crew. Who is connected right now, and a way to tell them "something changed" (never the data itself:
// the web refetches through the normal, authorised API). One user can have several tabs or devices open.
import { Injectable } from '@nestjs/common';

export interface LiveSocket {
  readyState: number;
  bufferedAmount: number;
  send(data: string): void;
  close(code?: number, reason?: string): void;
}
export const SOCKET_OPEN = 1;
export const MAX_CONNECTIONS_PER_USER = 5;
export const MAX_BUFFERED_BYTES = 64 * 1024;

/** Everything the server ever sends. Ids only. */
export type LiveMessage =
  | { t: 'feed'; g: string } // the feed, board and ranking of group g changed
  | { t: 'comments'; g: string; p: string } // the comments of post p changed
  | { t: 'notifications' }
  | { t: 'friends' }; // a friend came online or went offline

@Injectable()
export class RealtimeHub {
  private readonly byUser = new Map<string, Set<LiveSocket>>();

  /** `first` is true when this is the user's only connection (they just came online). */
  add(userId: string, s: LiveSocket): { first: boolean } {
    let set = this.byUser.get(userId);
    if (!set) { set = new Set(); this.byUser.set(userId, set); }
    const first = set.size === 0;
    if (set.size >= MAX_CONNECTIONS_PER_USER) {
      const oldest = set.values().next().value as LiveSocket;
      set.delete(oldest);
      oldest.close(4429, 'Too many connections');
    }
    set.add(s);
    return { first };
  }

  /** `last` is true when the user has no connection left (they just went offline). Safe to call twice. */
  remove(userId: string, s: LiveSocket): { last: boolean } {
    const set = this.byUser.get(userId);
    if (!set || !set.delete(s)) return { last: false };
    if (set.size === 0) { this.byUser.delete(userId); return { last: true }; }
    return { last: false };
  }

  isOnline(userId: string) { return (this.byUser.get(userId)?.size ?? 0) > 0; }
  connectionCount() { let n = 0; for (const s of this.byUser.values()) n += s.size; return n; }
  onlineUserIds() { return [...this.byUser.keys()]; }

  /** Returns how many sockets got the message. A slow or closed socket is skipped, never waited for. */
  sendToUsers(userIds: Iterable<string>, msg: LiveMessage): number {
    const data = JSON.stringify(msg);
    let sent = 0;
    for (const id of new Set(userIds)) {
      for (const s of this.byUser.get(id) ?? []) {
        if (s.readyState !== SOCKET_OPEN || s.bufferedAmount > MAX_BUFFERED_BYTES) continue;
        try { s.send(data); sent++; } catch { /* the close event cleans up */ }
      }
    }
    return sent;
  }
}
