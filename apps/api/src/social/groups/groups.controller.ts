// Owned by crew. Groups, group feed, posts, likes, comments. Everything needs a session (global AuthGuard).
import {
  BadRequestException, Body, Controller, Delete, Get, Header, HttpCode, Inject, Param, ParseUUIDPipe, Patch, Post, Put, Query,
  StreamableFile, UploadedFile, UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { CurrentUser } from '@stepzero/contracts';
import { CurrentUserParam } from '../../auth/current-user.decorator';
import { parseBody } from '../../auth/zod';
import { addMembersSchema, commentSchema, createGroupSchema, feedQuerySchema, postFieldsSchema, renameGroupSchema } from '@stepzero/contracts';
import { GroupsService } from './groups.service';
import { POST_PHOTO_MAX_BYTES } from './post-photo.store';
import { PostsService } from './posts.service';
import { FeedService } from '../activities/feed.service';

const uuid = () => new ParseUUIDPipe();

function readPostFields(body: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const k of ['text', 'recipeId', 'recipeName'] as const) if (typeof body[k] === 'string' && body[k] !== '') out[k] = body[k];
  if (typeof body.workout === 'string' && body.workout !== '') {
    try { out.workout = JSON.parse(body.workout); } catch { out.workout = null; } // null fails the schema: "Invalid input"
  }
  return out;
}

@Controller()
export class GroupsController {
  constructor(private readonly groups: GroupsService, private readonly posts: PostsService, private readonly feeds: FeedService) {}

  // ---- groups ----
  @Get('groups') list(@CurrentUserParam() me: CurrentUser) { return this.groups.list(me.id); }
  @Post('groups') create(@CurrentUserParam() me: CurrentUser, @Body() body: unknown) { return this.groups.create(me.id, parseBody(createGroupSchema, body)); }
  @Get('groups/:id') get(@CurrentUserParam() me: CurrentUser, @Param('id', uuid()) id: string) { return this.groups.get(me.id, id); }

  @Patch('groups/:id') @HttpCode(204)
  rename(@CurrentUserParam() me: CurrentUser, @Param('id', uuid()) id: string, @Body() body: unknown) { return this.groups.rename(me.id, id, parseBody(renameGroupSchema, body).name); }

  @Delete('groups/:id') @HttpCode(204)
  remove(@CurrentUserParam() me: CurrentUser, @Param('id', uuid()) id: string) { return this.groups.delete(me.id, id); }

  @Post('groups/:id/members') @HttpCode(204)
  addMembers(@CurrentUserParam() me: CurrentUser, @Param('id', uuid()) id: string, @Body() body: unknown) { return this.groups.addMembers(me.id, id, parseBody(addMembersSchema, body).memberIds); }

  @Delete('groups/:id/members/:userId') @HttpCode(204)
  removeMember(@CurrentUserParam() me: CurrentUser, @Param('id', uuid()) id: string, @Param('userId', uuid()) userId: string) { return this.groups.removeMember(me.id, id, userId); }

  @Post('groups/:id/leave') @HttpCode(204)
  leave(@CurrentUserParam() me: CurrentUser, @Param('id', uuid()) id: string) { return this.groups.leave(me.id, id); }

  // ---- feed and posts ----
  @Get('groups/:id/feed')
  feed(@CurrentUserParam() me: CurrentUser, @Param('id', uuid()) id: string, @Query() query: unknown) { return this.feeds.feed(me.id, id, parseBody(feedQuerySchema, query)); }

  @Post('groups/:id/posts')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: POST_PHOTO_MAX_BYTES, files: 1 } }))
  createPost(
    @CurrentUserParam() me: CurrentUser, @Param('id', uuid()) id: string,
    @Body() body: Record<string, unknown>, @UploadedFile() file?: { buffer: Buffer },
  ) {
    if (!body || typeof body !== 'object') throw new BadRequestException('Write something or add a photo.');
    return this.posts.create(me.id, id, parseBody(postFieldsSchema, readPostFields(body)), file?.buffer);
  }

  @Delete('posts/:id') @HttpCode(204)
  deletePost(@CurrentUserParam() me: CurrentUser, @Param('id', uuid()) id: string) { return this.posts.delete(me.id, id); }

  @Get('posts/:id/photo')
  @Header('Content-Type', 'image/webp') @Header('Cache-Control', 'private, max-age=86400') @Header('X-Content-Type-Options', 'nosniff')
  async photo(@CurrentUserParam() me: CurrentUser, @Param('id', uuid()) id: string) { return new StreamableFile(await this.posts.photo(me.id, id)); }

  @Put('posts/:id/like') @HttpCode(204)
  like(@CurrentUserParam() me: CurrentUser, @Param('id', uuid()) id: string) { return this.posts.like(me.id, id); }
  @Delete('posts/:id/like') @HttpCode(204)
  unlike(@CurrentUserParam() me: CurrentUser, @Param('id', uuid()) id: string) { return this.posts.unlike(me.id, id); }

  @Get('posts/:id/comments')
  comments(@CurrentUserParam() me: CurrentUser, @Param('id', uuid()) id: string) { return this.posts.comments(me.id, id); }
  @Post('posts/:id/comments')
  comment(@CurrentUserParam() me: CurrentUser, @Param('id', uuid()) id: string, @Body() body: unknown) { return this.posts.comment(me.id, id, parseBody(commentSchema, body).text); }
  @Delete('comments/:id') @HttpCode(204)
  deleteComment(@CurrentUserParam() me: CurrentUser, @Param('id', uuid()) id: string) { return this.posts.deleteComment(me.id, id); }
}
