// Owned by crew. `@CurrentUserParam() user: CurrentUser` in any controller (docs/contracts.md).
import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { CurrentUser } from '@stepzero/contracts';

export const CurrentUserParam = createParamDecorator((_: unknown, ctx: ExecutionContext): CurrentUser =>
  ctx.switchToHttp().getRequest<{ user: CurrentUser }>().user,
);
