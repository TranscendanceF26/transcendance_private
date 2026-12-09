import { ConflictException, HttpException, HttpStatus, Injectable, UnauthorizedException } from '@nestjs/common';
import type { CurrentUser } from '@stepzero/contracts';
import { PrismaService } from '../platform/prisma.service';
import { LoginLimiter } from './login-limiter';
import { PasswordService } from './password.service';
import type { LoginInput, SignupInput } from './schemas';
import { SessionService, toCurrentUser } from './session.service';

type Result = { user: CurrentUser; token: string; expiresAt: Date };

@Injectable()
export class AuthService {
  private readonly limiter = new LoginLimiter();

  constructor(private readonly prisma: PrismaService, private readonly passwords: PasswordService, private readonly sessions: SessionService) {}

  async signup(input: SignupInput): Promise<Result> {
    const passwordHash = await this.passwords.hash(input.password);
    let user;
    try {
      user = await this.prisma.user.create({ data: { email: input.email, passwordHash, termsAcceptedAt: new Date() } });
    } catch (e) {
      // unique constraint on email: safe even when two signups race
      if ((e as { code?: string }).code === 'P2002') throw new ConflictException('An account with this email already exists.');
      throw e;
    }
    return { user: toCurrentUser(user), ...(await this.sessions.create(user.id)) };
  }

  async login(input: LoginInput): Promise<Result> {
    if (this.limiter.isBlocked(input.email)) throw new HttpException('Too many attempts. Try again in a few minutes.', HttpStatus.TOO_MANY_REQUESTS);
    const user = await this.prisma.user.findUnique({ where: { email: input.email } });
    const ok = user?.passwordHash ? await this.passwords.verify(user.passwordHash, input.password) : (await this.passwords.verifyDummy(input.password), false);
    if (!user || !ok) {
      this.limiter.recordFailure(input.email);
      throw new UnauthorizedException('Wrong email or password.'); // same message for both: no account enumeration
    }
    this.limiter.reset(input.email);
    return { user: toCurrentUser(user), ...(await this.sessions.create(user.id)) };
  }
}
