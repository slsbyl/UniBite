import { Body, Controller, DefaultValuePipe, Get, Param, ParseIntPipe, Patch, Post, Query, Req, UseGuards, UseInterceptors } from '@nestjs/common';
import { OrdersService } from './orders.service';
import { CreateOrderDto, GroupUpdateDto, UpdateStatusDto, VerifyQrDto } from './dto/order.dto';
import { JwtAuthGuard } from '../common/jwt-auth.guard';
import { RolesGuard } from '../common/roles.guard';
import { Roles } from '../common/roles.decorator';
import { InternalKeyGuard } from '../common/internal-key.guard';
import { ParseObjectIdPipe } from '../common/parse-object-id.pipe';
import { ResponseInterceptor } from '../common/response.interceptor';
import { OrderStatus } from './schemas/order.schema';

@Controller('orders')
@UseInterceptors(ResponseInterceptor)
export class OrdersController {
  constructor(private svc: OrdersService) {}

  @UseGuards(JwtAuthGuard, RolesGuard) @Roles('student')
  @Post() create(@Body() dto: CreateOrderDto, @Req() req) { return this.svc.create(dto, req.user); }

  @UseGuards(JwtAuthGuard, RolesGuard) @Roles('student')
  @Get('my') my(@Req() req) { return this.svc.my(req.user.id); }

  @Get('eta')
  eta(@Query('restaurantId', ParseObjectIdPipe) rid: string, @Query('items', new DefaultValuePipe(1), ParseIntPipe) n: number) { return this.svc.eta(rid, n); }

  @Get('stats/popular') popular() { return this.svc.popular(); }

  @UseGuards(JwtAuthGuard, RolesGuard) @Roles('admin')
  @Get('stats/summary') summary() { return this.svc.summary(); }

  @UseGuards(JwtAuthGuard, RolesGuard) @Roles('restaurant', 'admin')
  @Get('restaurant/:restaurantId')
  byRestaurant(@Param('restaurantId', ParseObjectIdPipe) rid: string, @Query('all') all: string, @Req() req) { return this.svc.byRestaurant(rid, req.user, all === 'true'); }

  @UseGuards(JwtAuthGuard, RolesGuard) @Roles('restaurant', 'admin')
  @Post('verify-qr') verify(@Body() dto: VerifyQrDto, @Req() req) { return this.svc.verifyQr(dto.qrToken, req.user); }

  // ----- internal -----
  @UseGuards(InternalKeyGuard) @Get('internal/:id') internalGet(@Param('id', ParseObjectIdPipe) id: string) { return this.svc.internalGet(id); }
  @UseGuards(InternalKeyGuard) @Post('internal/group-update') groupUpdate(@Body() dto: GroupUpdateDto) { return this.svc.groupUpdate(dto.code, dto.group); }

  @UseGuards(JwtAuthGuard)
  @Get(':id') one(@Param('id', ParseObjectIdPipe) id: string, @Req() req) { return this.svc.getOne(id, req.user); }

  @UseGuards(JwtAuthGuard, RolesGuard) @Roles('restaurant', 'admin')
  @Patch(':id/status') status(@Param('id', ParseObjectIdPipe) id: string, @Body() dto: UpdateStatusDto, @Req() req) {
    return this.svc.updateStatus(id, dto.status as OrderStatus, req.user);
  }

  @UseGuards(JwtAuthGuard, RolesGuard) @Roles('student')
  @Post(':id/reorder') reorder(@Param('id', ParseObjectIdPipe) id: string, @Req() req) { return this.svc.reorder(id, req.user); }

  @UseGuards(JwtAuthGuard, RolesGuard) @Roles('student')
  @Post(':id/cancel') cancel(@Param('id', ParseObjectIdPipe) id: string, @Req() req) { return this.svc.cancel(id, req.user); }
}
