import { Injectable } from '@nestjs/common';
import { ROUTES } from './routes';

/** Pings every downstream service's /health so you can see the whole system's status in one call. */
@Injectable()
export class GatewayHealthService {
  async all() {
    const out: Record<string, any> = {};
    await Promise.all(Object.entries(ROUTES).map(async ([prefix, target]) => {
      const t0 = Date.now();
      try {
        const r = await fetch(`${target}/health`, { signal: AbortSignal.timeout(8000) });
        out[prefix] = { up: r.ok, ms: Date.now() - t0, target };
      } catch { out[prefix] = { up: false, ms: Date.now() - t0, target }; }
    }));
    return out;
  }
}
