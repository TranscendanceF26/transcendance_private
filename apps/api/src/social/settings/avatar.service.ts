// Owned by crew. Avatars: validated by content (not by extension), re-encoded to a 256x256 WebP (which drops
// EXIF, GPS and any other metadata), stored on disk in AVATAR_DIR (a Docker volume).
import { BadRequestException, Injectable } from '@nestjs/common';
import type { CurrentUser } from '@stepzero/contracts';
import { randomBytes } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { toCurrentUser } from '../../auth/session.service';
import { PrismaService } from '../../platform/prisma.service';

export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;
export const AVATAR_SIZE = 256;
export const AVATAR_FILE_RE = /^[0-9a-f-]{36}-[0-9a-f]{16}\.webp$/;
const ALLOWED_FORMATS = new Set(['jpeg', 'png', 'webp']);
const MAX_PIXELS = 24_000_000; // refuse decompression bombs

export async function processAvatar(input: Buffer): Promise<Buffer> {
  let format: string | undefined;
  try {
    format = (await sharp(input, { limitInputPixels: MAX_PIXELS }).metadata()).format;
  } catch {
    throw new BadRequestException('This file is not a valid image.');
  }
  if (!format || !ALLOWED_FORMATS.has(format)) throw new BadRequestException('Use a JPEG, PNG or WebP image.');
  try {
    return await sharp(input, { limitInputPixels: MAX_PIXELS })
      .rotate() // apply the EXIF orientation first, then the metadata is dropped on output
      .resize(AVATAR_SIZE, AVATAR_SIZE, { fit: 'cover' })
      .webp({ quality: 82 })
      .toBuffer();
  } catch {
    throw new BadRequestException('This file is not a valid image.');
  }
}

const urlFor = (name: string) => `/api/avatars/${name}`;
const nameFromUrl = (url: string | null | undefined) => {
  const name = url?.startsWith('/api/avatars/') ? url.slice('/api/avatars/'.length) : null;
  return name && AVATAR_FILE_RE.test(name) ? name : null;
};

@Injectable()
export class AvatarService {
  constructor(private readonly prisma: PrismaService) {}

  private dir() {
    return process.env.AVATAR_DIR ?? path.resolve(process.cwd(), 'data/avatars');
  }

  async set(userId: string, input: Buffer): Promise<CurrentUser> {
    const out = await processAvatar(input);
    const name = `${userId}-${randomBytes(8).toString('hex')}.webp`;
    await mkdir(this.dir(), { recursive: true });
    await writeFile(path.join(this.dir(), name), out);
    const prev = await this.prisma.user.findUnique({ where: { id: userId }, select: { avatarUrl: true } });
    const user = await this.prisma.user.update({ where: { id: userId }, data: { avatarUrl: urlFor(name) } });
    await this.removeFile(prev?.avatarUrl);
    return toCurrentUser(user);
  }

  async clear(userId: string): Promise<CurrentUser> {
    const prev = await this.prisma.user.findUnique({ where: { id: userId }, select: { avatarUrl: true } });
    const user = await this.prisma.user.update({ where: { id: userId }, data: { avatarUrl: null } });
    await this.removeFile(prev?.avatarUrl);
    return toCurrentUser(user);
  }

  /** Bytes of a stored avatar, or null. The name is checked against a strict pattern: no path traversal. */
  async read(name: string): Promise<Buffer | null> {
    if (!AVATAR_FILE_RE.test(name)) return null;
    return readFile(path.join(this.dir(), name)).catch(() => null);
  }

  private async removeFile(url: string | null | undefined) {
    const name = nameFromUrl(url);
    if (name) await rm(path.join(this.dir(), name), { force: true });
  }
}
