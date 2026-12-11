import { Body, Controller, HttpCode, Post, Req, Res, UseGuards } from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import type { CurrentUser } from '@stepzero/contracts';
import type { Request, Response } from 'express';
import { CurrentUserParam } from './current-user.decorator';
import { AuthService } from './auth.service';
import { readCookie } from './cookies';
import { Public } from './public.decorator';
import { changePasswordSchema, loginSchema, signupSchema } from '@stepzero/contracts';
import { SESSION_COOKIE, SessionService } from './session.service';
import { parseBody } from './zod';

const cookieOpts = () => ({ httpOnly: true, sameSite: 'lax' as const, secure: process.env.COOKIE_INSECURE !== 'true', path: '/' });

@Controller('auth')
@UseGuards(ThrottlerGuard) // without it the @Throttle limits below are not enforced
export class AuthController {
  constructor(private readonly auth: AuthService, private readonly sessions: SessionService) {}

  @Public() @Post('signup') @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async signup(@Body() body: unknown, @Res({ passthrough: true }) res: Response): Promise<CurrentUser> {
    const { user, token, expiresAt } = await this.auth.signup(parseBody(signupSchema, body));
    res.cookie(SESSION_COOKIE, token, { ...cookieOpts(), expires: expiresAt });
    return user;
  }

  @Public() @Post('login') @HttpCode(200) @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async login(@Body() body: unknown, @Res({ passthrough: true }) res: Response): Promise<CurrentUser> {
    const { user, token, expiresAt } = await this.auth.login(parseBody(loginSchema, body));
    res.cookie(SESSION_COOKIE, token, { ...cookieOpts(), expires: expiresAt });
    return user;
  }

  @Public() @Post('logout') @HttpCode(204)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<void> {
    const token = readCookie(req.headers.cookie, SESSION_COOKIE);
    if (token) await this.sessions.revoke(token);
    res.clearCookie(SESSION_COOKIE, cookieOpts());
  }

  @Post('password') @HttpCode(204) @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async changePassword(@CurrentUserParam() user: CurrentUser, @Body() body: unknown, @Req() req: Request): Promise<void> {
    const keep = readCookie(req.headers.cookie, SESSION_COOKIE);
    await this.auth.changePassword(user.id, parseBody(changePasswordSchema, body), keep);
  }
}
