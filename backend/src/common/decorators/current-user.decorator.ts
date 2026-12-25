import { createParamDecorator, ExecutionContext } from '@nestjs/common';

/** Injecte l'utilisateur courant dans un handler : `@CurrentUser() user` */
export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext) => ctx.switchToHttp().getRequest().user,
);
