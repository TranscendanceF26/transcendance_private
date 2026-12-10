// Owned by crew. Post photos: validated by content, re-encoded to WebP (max 1280 px; EXIF and GPS dropped),
// stored in POST_PHOTO_DIR as <postId>.webp (a Docker volume). Only group members can read them (see posts.controller).
import { BadRequestException, Injectable } from '@nestjs/common';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

export const POST_PHOTO_MAX_BYTES = 4 * 1024 * 1024;
const ALLOWED = new Set(['jpeg', 'png', 'webp']);
const MAX_PIXELS = 40_000_000;
const UUID_RE = /^[0-9a-f-]{36}$/;

export async function processPostPhoto(input: Buffer): Promise<Buffer> {
  let format: string | undefined;
  try { format = (await sharp(input, { limitInputPixels: MAX_PIXELS }).metadata()).format; } catch { throw new BadRequestException('This file is not a valid image.'); }
  if (!format || !ALLOWED.has(format)) throw new BadRequestException('Use a JPEG, PNG or WebP image.');
  try {
    return await sharp(input, { limitInputPixels: MAX_PIXELS }).rotate().resize(1280, 1280, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();
  } catch { throw new BadRequestException('This file is not a valid image.'); }
}

@Injectable()
export class PostPhotoStore {
  private dir() { return process.env.POST_PHOTO_DIR ?? path.resolve(process.cwd(), 'data/posts'); }
  private file(postId: string) { return UUID_RE.test(postId) ? path.join(this.dir(), `${postId}.webp`) : null; }

  async save(postId: string, bytes: Buffer): Promise<void> {
    const f = this.file(postId);
    if (!f) throw new BadRequestException('Invalid post.');
    await mkdir(this.dir(), { recursive: true });
    await writeFile(f, bytes);
  }
  async read(postId: string): Promise<Buffer | null> {
    const f = this.file(postId);
    return f ? readFile(f).catch(() => null) : null;
  }
  async remove(postIds: string[]): Promise<void> {
    await Promise.all(postIds.map((id) => { const f = this.file(id); return f ? rm(f, { force: true }) : undefined; }));
  }
}
