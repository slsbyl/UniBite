import { NextFunction, Request, Response } from 'express';
import * as jwt from 'jsonwebtoken';

/** Verifies the JWT (if present) and forwards the identity to services as x-user-* headers. */
export function authMiddleware(req: Request, res: Response, next: NextFunction) {
  // clients must never be able to fake internal headers
  delete req.headers['x-internal-key'];
  delete req.headers['x-user-id'];
  delete req.headers['x-user-role'];
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) {
    try {
      const p: any = jwt.verify(header.slice(7), process.env.JWT_SECRET || 'dev-secret');
      req.headers['x-user-id'] = p.sub;
      req.headers['x-user-role'] = p.role;
    } catch {
      return res.status(401).json({ statusCode: 401, message: 'Invalid or expired token' });
    }
  }
  next();
}

/** Service-to-service endpoints (/internal/) are never reachable from outside. */
export function blockInternal(req: Request, res: Response, next: NextFunction) {
  if (/\/internal(\/|$)/.test(req.path)) return res.status(403).json({ statusCode: 403, message: 'Not exposed' });
  next();
}

/** Tiny in-memory rate limiter: 600 requests / minute / IP. */
const hits = new Map<string, { n: number; reset: number }>();
export function rateLimit(req: Request, res: Response, next: NextFunction) {
  const key = String(req.headers['x-forwarded-for'] || req.ip);
  const now = Date.now();
  const h = hits.get(key);
  if (!h || h.reset < now) hits.set(key, { n: 1, reset: now + 60_000 });
  else if (++h.n > 600) return res.status(429).json({ statusCode: 429, message: 'Too many requests' });
  next();
}
