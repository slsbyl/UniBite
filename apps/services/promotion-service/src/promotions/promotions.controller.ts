import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, UseGuards, UseInterceptors } from '@nestjs/common';
import { PromotionsService } from './promotions.service';
import { ApplyDto, CreatePromotionDto, CreateSubscriptionDto, InternalApplyDto } from './dto/promotion.dto';
import { JwtAuthGuard } from '../common/jwt-auth.guard';
import { RolesGuard } from '../common/roles.guard';
import { Roles } from '../common/roles.decorator';
import { InternalKeyGuard } from '../common/internal-key.guard';
import { ParseObjectIdPipe } from '../common/parse-object-id.pipe';
import { ResponseInterceptor } from '../common/response.interceptor';

@Controller('promotions')
@UseInterceptors(ResponseInterceptor)
export class PromotionsController {
  constructor(private svc: PromotionsService) {}

  @Get('active') active() { return this.svc.active(); }

  @UseGuards(JwtAuthGuard, RolesGuard) @Roles('student')
  @HttpCode(200) @Post('apply') apply(@Body() dto: ApplyDto) { return this.svc.apply(dto.code, dto.subtotal, dto.restaurantId, false); }

  @UseGuards(JwtAuthGuard, RolesGuard) @Roles('admin')
  @Get() all() { return this.svc.all(); }

  @UseGuards(JwtAuthGuard, RolesGuard) @Roles('admin')
  @Post() create(@Body() dto: CreatePromotionDto) { return this.svc.create(dto); }

  @UseGuards(JwtAuthGuard, RolesGuard) @Roles('admin')
  @Patch(':id/active') setActive(@Param('id', ParseObjectIdPipe) id: string, @Body('active') active: boolean) { return this.svc.setActive(id, !!active); }

  // ---- outbound webhooks (admin) ----
  @UseGuards(JwtAuthGuard, RolesGuard) @Roles('admin')
  @Post('webhooks/subscriptions') addSub(@Body() dto: CreateSubscriptionDto) { return this.svc.addSubscription(dto); }

  @UseGuards(JwtAuthGuard, RolesGuard) @Roles('admin')
  @Get('webhooks/subscriptions') subs() { return this.svc.listSubscriptions(); }

  @UseGuards(JwtAuthGuard, RolesGuard) @Roles('admin')
  @Delete('webhooks/subscriptions/:id') delSub(@Param('id', ParseObjectIdPipe) id: string) { return this.svc.removeSubscription(id); }

  @UseGuards(JwtAuthGuard, RolesGuard) @Roles('admin')
  @Get('webhooks/deliveries') deliveries() { return this.svc.listDeliveries(); }

  // ---- internal ----
  @UseGuards(InternalKeyGuard) @HttpCode(200)
  @Post('internal/apply') internalApply(@Body() dto: InternalApplyDto) { return this.svc.apply(dto.code, dto.subtotal, dto.restaurantId, dto.commit); }
}
