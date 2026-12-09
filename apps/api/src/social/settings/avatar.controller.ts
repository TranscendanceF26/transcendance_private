// Owned by crew. POST/DELETE /api/me/avatar, GET /api/avatars/:file (signed-in users only, via the global AuthGuard).
import { BadRequestException, Controller, Delete, Get, Header, NotFoundException, Param, Post, StreamableFile, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { CurrentUser } from '@stepzero/contracts';
import { memoryStorage } from 'multer';
import { CurrentUserParam } from '../../auth/current-user.decorator';
import { AVATAR_MAX_BYTES, AvatarService } from './avatar.service';

@Controller()
export class AvatarController {
  constructor(private readonly avatars: AvatarService) {}

  @Post('me/avatar')
  @UseInterceptors(FileInterceptor('file', { storage: memoryStorage(), limits: { fileSize: AVATAR_MAX_BYTES, files: 1 } }))
  upload(@CurrentUserParam() user: CurrentUser, @UploadedFile() file?: { buffer: Buffer }): Promise<CurrentUser> {
    if (!file) throw new BadRequestException('Choose an image.');
    return this.avatars.set(user.id, file.buffer);
  }

  @Delete('me/avatar')
  remove(@CurrentUserParam() user: CurrentUser): Promise<CurrentUser> {
    return this.avatars.clear(user.id);
  }

  @Get('avatars/:file')
  @Header('Content-Type', 'image/webp')
  @Header('Cache-Control', 'private, max-age=31536000, immutable') // the file name changes on every upload
  @Header('X-Content-Type-Options', 'nosniff')
  async get(@Param('file') file: string): Promise<StreamableFile> {
    const bytes = await this.avatars.read(file);
    if (!bytes) throw new NotFoundException();
    return new StreamableFile(bytes);
  }
}
