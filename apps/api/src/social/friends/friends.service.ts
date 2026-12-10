// Owned by crew. Friends: search, requests (send, accept, decline, cancel), list, remove.
// Every state change is ONE conditional write (updateMany/deleteMany with the expected state in the where clause),
// so two people clicking at the same time can never leave the data in a half state.
import { BadRequestException, ConflictException, HttpException, HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import { LoginLimiter } from '../../auth/login-limiter';
import { PrismaService } from '../../platform/prisma.service';
import type { SendRequestInput } from './friends.schemas';

export const ONLINE_WINDOW_MS = 2 * 60_000;
export const MAX_PENDING_OUT = 30;
const SEARCH_LIMIT = 10;

export interface PublicUser { id: string; displayName: string; avatarUrl: string | null }
export interface FriendView extends PublicUser { online: boolean }
export type Relation = 'none' | 'friend' | 'request_sent' | 'request_received';

const publicSelect = { id: true, displayName: true, avatarUrl: true, lastSeenAt: true } as const;
type Row = { id: string; displayName: string; avatarUrl: string | null; lastSeenAt: Date | null };
const toPublic = (u: Row): PublicUser => ({ id: u.id, displayName: u.displayName, avatarUrl: u.avatarUrl });

/** Ids stored sorted, so a pair has exactly one possible row. */
export const pair = (a: string, b: string) => (a < b ? { userLowId: a, userHighId: b } : { userLowId: b, userHighId: a });

@Injectable()
export class FriendsService {
  private readonly searchLimiter = new LoginLimiter(30, 60_000); // 30 searches a minute per user (it counts calls here)

  now = () => Date.now(); // overridable in tests (a field, not a constructor parameter: Nest would try to inject it)

  constructor(private readonly prisma: PrismaService) {}

  private isOnline(u: Row) {
    return !!u.lastSeenAt && this.now() - u.lastSeenAt.getTime() < ONLINE_WINDOW_MS;
  }

  async list(me: string) {
    const rows = await this.prisma.friendship.findMany({
      where: { OR: [{ userLowId: me }, { userHighId: me }] },
      include: { low: { select: publicSelect }, high: { select: publicSelect } },
      orderBy: { createdAt: 'desc' },
    });
    const friends: FriendView[] = [];
    const incoming: { id: string; from: PublicUser }[] = [];
    const outgoing: { id: string; to: PublicUser }[] = [];
    for (const r of rows) {
      const other = r.userLowId === me ? r.high : r.low;
      if (r.status === 'ACCEPTED') friends.push({ ...toPublic(other), online: this.isOnline(other) }); // online status: accepted friends only
      else if (r.requesterId === me) outgoing.push({ id: r.id, to: toPublic(other) });
      else incoming.push({ id: r.id, from: toPublic(other) });
    }
    friends.sort((a, b) => Number(b.online) - Number(a.online) || a.displayName.localeCompare(b.displayName));
    return { friends, incoming, outgoing };
  }

  /** Search by name. Never returns emails; people who have not finished onboarding (no name yet) are not listed. */
  async search(me: string, q: string): Promise<(PublicUser & { relation: Relation })[]> {
    if (this.searchLimiter.isBlocked(me)) throw new HttpException('Too many searches. Try again in a minute.', HttpStatus.TOO_MANY_REQUESTS);
    this.searchLimiter.recordFailure(me);
    const users = await this.prisma.user.findMany({
      where: { id: { not: me }, displayName: { contains: q, mode: 'insensitive' } },
      select: publicSelect,
      orderBy: { displayName: 'asc' },
      take: SEARCH_LIMIT,
    });
    const named = users.filter((u) => u.displayName.trim() !== '');
    const rels = named.length
      ? await this.prisma.friendship.findMany({
          where: { OR: [{ userLowId: me, userHighId: { in: named.map((u) => u.id) } }, { userHighId: me, userLowId: { in: named.map((u) => u.id) } }] },
        })
      : [];
    return named.map((u) => {
      const r = rels.find((x) => x.userLowId === u.id || x.userHighId === u.id);
      const relation: Relation = !r ? 'none' : r.status === 'ACCEPTED' ? 'friend' : r.requesterId === me ? 'request_sent' : 'request_received';
      return { ...toPublic(u), relation };
    });
  }

  /** Send a request. If the other person already asked you, it is accepted instead (you both want it). */
  async sendRequest(me: string, input: SendRequestInput): Promise<{ status: 'sent' | 'accepted' | 'already_sent' }> {
    let targetId = input.userId;
    if (!targetId) {
      const u = await this.prisma.user.findUnique({ where: { email: input.email! }, select: { id: true } });
      // an unknown email answers like a known one: this form must not tell who has an account
      if (!u) return { status: 'sent' };
      targetId = u.id;
    } else if (!(await this.prisma.user.findUnique({ where: { id: targetId }, select: { id: true } }))) {
      throw new NotFoundException('User not found.');
    }
    if (targetId === me) throw new BadRequestException("You can't add yourself.");

    const key = pair(me, targetId);
    try {
      if ((await this.prisma.friendship.count({ where: { requesterId: me, status: 'PENDING' } })) >= MAX_PENDING_OUT) {
        throw new BadRequestException('Too many pending requests. Wait for answers before sending more.');
      }
      await this.prisma.friendship.create({ data: { ...key, requesterId: me, status: 'PENDING' } });
      return { status: 'sent' };
    } catch (e) {
      if ((e as { code?: string }).code !== 'P2002') throw e;
    }

    // the pair already has a row (or someone created it a millisecond ago)
    const existing = await this.prisma.friendship.findUnique({ where: { userLowId_userHighId: key } });
    if (!existing) throw new ConflictException('Please try again.');
    if (existing.status === 'ACCEPTED') throw new ConflictException('You are already friends.');
    if (existing.requesterId === me) return { status: 'already_sent' };
    const done = await this.prisma.friendship.updateMany({ where: { id: existing.id, status: 'PENDING' }, data: { status: 'ACCEPTED', acceptedAt: new Date(this.now()) } });
    return done.count === 1 ? { status: 'accepted' } : { status: 'already_sent' };
  }

  /** Only the person who received the request can accept it. */
  async accept(me: string, id: string): Promise<void> {
    const r = await this.prisma.friendship.updateMany({
      where: { id, status: 'PENDING', requesterId: { not: me }, OR: [{ userLowId: me }, { userHighId: me }] },
      data: { status: 'ACCEPTED', acceptedAt: new Date(this.now()) },
    });
    if (r.count !== 1) throw new NotFoundException('Request not found.');
  }

  /** The receiver declines: the row is deleted, nothing tells the sender (they just see it disappear). */
  async decline(me: string, id: string): Promise<void> {
    const r = await this.prisma.friendship.deleteMany({
      where: { id, status: 'PENDING', requesterId: { not: me }, OR: [{ userLowId: me }, { userHighId: me }] },
    });
    if (r.count !== 1) throw new NotFoundException('Request not found.');
  }

  /** The sender takes the request back. */
  async cancel(me: string, id: string): Promise<void> {
    const r = await this.prisma.friendship.deleteMany({ where: { id, status: 'PENDING', requesterId: me } });
    if (r.count !== 1) throw new NotFoundException('Request not found.');
  }

  async remove(me: string, otherUserId: string): Promise<void> {
    const r = await this.prisma.friendship.deleteMany({ where: { ...pair(me, otherUserId), status: 'ACCEPTED' } });
    if (r.count !== 1) throw new NotFoundException('Friend not found.');
  }
}
