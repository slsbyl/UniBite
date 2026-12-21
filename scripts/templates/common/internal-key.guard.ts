import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';

/** Guard: service-to-service calls must send x-internal-key (never exposed through the gateway). */
@Injectable()
export class InternalKeyGuard implements CanActivate {
  canActivate(ctx: ExecutionContext): boolean {
    const req = ctx.switchToHttp().getRequest();
    if (req.headers['x-internal-key'] !== (process.env.INTERNAL_KEY || 'dev-internal-key')) {
      throw new ForbiddenException('Internal endpoint');
    }
    return true;
  }
}
