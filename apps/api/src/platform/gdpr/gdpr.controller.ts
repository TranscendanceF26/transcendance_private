// Owned by platform. Settings, Your data: download everything as one JSON file, or delete the account (type DELETE).
// Both send a confirmation email.
import { Body, Controller, Get, HttpCode, HttpException, HttpStatus, Post, Res } from '@nestjs/common';
import { deleteAccountInput, type CurrentUser } from '@stepzero/contracts';
import type { Response } from 'express';
import { CurrentUserParam } from '../../auth/current-user.decorator';
import { SESSION_COOKIE } from '../../auth/session.service';
import { today } from '../../plan/dates';
import { RateLimiter } from '../public-api/rate-limiter';
import { parseInput } from '../validate';
import { Gdpr } from './gdpr.service';

@Controller('platform/data')
export class GdprController {
  private readonly exports = new RateLimiter(3, 60_000); // an export reads every table: 3 a minute per user

  constructor(private readonly gdpr: Gdpr) {}

  @Get('export')
  async export(@CurrentUserParam() u: CurrentUser, @Res({ passthrough: true }) res: Response) {
    const r = this.exports.hit(u.id);
    if (!r.allowed) {
      res.setHeader('Retry-After', String(r.resetS));
      throw new HttpException(`Too many downloads: try again in ${r.resetS} s.`, HttpStatus.TOO_MANY_REQUESTS);
    }
    const { data, emailed } = await this.gdpr.export(u.id);
    res.setHeader('Content-Disposition', `attachment; filename="stepzero-data-${today()}.json"`);
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Email-Sent', emailed ? 'true' : 'false');
    return data;
  }

  @Post('delete')
  @HttpCode(200)
  async delete(@CurrentUserParam() u: CurrentUser, @Body() body: unknown, @Res({ passthrough: true }) res: Response) {
    parseInput(deleteAccountInput, body);
    const { emailed } = await this.gdpr.deleteAccount(u.id);
    res.clearCookie(SESSION_COOKIE, { httpOnly: true, sameSite: 'lax', secure: process.env.COOKIE_INSECURE !== 'true', path: '/' });
    return { deleted: true, emailed };
  }
}
