import { Body, Controller, Get, Headers, HttpCode, Post, Query, RawBodyRequest, Req, UseGuards, UseInterceptors, ParseIntPipe } from '@nestjs/common';
import { LoyaltyService } from './loyalty.service';
import { InternalRedeemDto } from './dto/loyalty.dto';
import { JwtAuthGuard } from '../common/jwt-auth.guard';
import { RolesGuard } from '../common/roles.guard';
import { Roles } from '../common/roles.decorator';
import { InternalKeyGuard } from '../common/internal-key.guard';
import { ResponseInterceptor } from '../common/response.interceptor';

@Controller('loyalty')
@UseInterceptors(ResponseInterceptor)
export class LoyaltyController {
  constructor(private svc: LoyaltyService) {}

  @UseGuards(JwtAuthGuard, RolesGuard) @Roles('student')
  @Get('me') me(@Req() req) { return this.svc.me(req.user.id); }

  @UseGuards(JwtAuthGuard, RolesGuard) @Roles('student')
  @Get('transactions') transactions(@Req() req) { return this.svc.transactions(req.user.id); }

  @UseGuards(JwtAuthGuard, RolesGuard) @Roles('student')
  @Get('redeem/preview') preview(@Query('points', ParseIntPipe) points: number) { return this.svc.preview(points); }

  @UseGuards(JwtAuthGuard, RolesGuard) @Roles('admin')
  @Get('admin/webhook-logs') logs() { return this.svc.webhookLogs(); }

  // ---------- Webhook receivers (public, protected by HMAC signature instead of JWT) ----------
  @HttpCode(200) @Post('webhooks/order-completed')
  completed(@Req() req: RawBodyRequest<any>, @Headers('x-signature') sig: string, @Headers('x-event-id') id: string, @Headers('x-event-type') type: string) {
    return this.svc.receive('completed', req.rawBody, sig, id, type || 'order.completed');
  }

  @HttpCode(200) @Post('webhooks/order-noshow')
  noshow(@Req() req: RawBodyRequest<any>, @Headers('x-signature') sig: string, @Headers('x-event-id') id: string, @Headers('x-event-type') type: string) {
    return this.svc.receive('noshow', req.rawBody, sig, id, type || 'order.noshow');
  }

  // ---------- internal ----------
  @UseGuards(InternalKeyGuard) @HttpCode(200)
  @Post('internal/redeem') redeem(@Body() dto: InternalRedeemDto) { return this.svc.internalRedeem(dto.userId, dto.points, dto.commit, dto.orderId); }
}
