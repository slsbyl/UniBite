import { Controller, Get } from '@nestjs/common';
import { GatewayHealthService } from './gateway-health.service';

@Controller('health')
export class HealthController {
  constructor(private h: GatewayHealthService) {}
  @Get() health() { return { status: 'ok', service: 'api-gateway', time: new Date().toISOString() }; }
  /** GET /health/all - wakes up sleeping free-tier services too (one call warms up the whole system). */
  @Get('all') all() { return this.h.all(); }
}
