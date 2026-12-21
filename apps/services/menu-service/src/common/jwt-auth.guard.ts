import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import * as jwt from 'jsonwebtoken';

/** Guard: verifies the Bearer JWT issued by auth-service and attaches req.user */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  canActivate(ctx: ExecutionContext): boolean {
    const req = ctx.switchToHttp().getRequest();
    const header: string = req.headers['authorization'] || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : req.query?.token;
    if (!token) throw new UnauthorizedException('Missing token');
    try {
      const p: any = jwt.verify(String(token), process.env.JWT_SECRET || 'dev-secret');
      req.user = { id: p.sub, role: p.role, email: p.email, name: p.name, restaurantId: p.restaurantId };
      return true;
    } catch {
      throw new UnauthorizedException('Invalid or expired token');
    }
  }
}
