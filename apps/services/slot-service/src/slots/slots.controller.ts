import { Body, Controller, Get, HttpCode, Post, Query, Req, Res, UseGuards, UseInterceptors } from '@nestjs/common';
import { Response } from 'express';
import { SlotsService } from './slots.service';
import { ConfirmDto, GenerateSlotsDto, HoldDto, ReleaseDto, ReserveDto } from './dto/slot.dto';
import { JwtAuthGuard } from '../common/jwt-auth.guard';
import { RolesGuard } from '../common/roles.guard';
import { Roles } from '../common/roles.decorator';
import { InternalKeyGuard } from '../common/internal-key.guard';
import { ResponseInterceptor } from '../common/response.interceptor';
import { campusNow } from '../common/time.util';
import { ParseObjectIdPipe } from '../common/parse-object-id.pipe';

@Controller('slots')
@UseInterceptors(ResponseInterceptor)
export class SlotsController {
  constructor(private svc: SlotsService) {}

  @Get() list(@Query('restaurantId', ParseObjectIdPipe) rid: string, @Query('date') date?: string) { return this.svc.list(rid, date || campusNow().date); }

  /** Long polling endpoint: GET /slots/wait?restaurantId=..&date=..&version=.. */
  @Get('wait')
  async wait(
    @Query('restaurantId', ParseObjectIdPipe) rid: string, // Pipe (custom): rejects malformed ids with 400
    @Query('date') date: string | undefined,
    @Query('version') version: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ) {
    const out = await this.svc.waitForChange(rid, date || campusNow().date, version ? Number(version) : undefined);
    if (!out) { res.status(204); return; }
    return out;
  }

  @Get('stats/rush') rush() { return this.svc.rushStats(); }

  @UseGuards(JwtAuthGuard, RolesGuard) @Roles('restaurant', 'admin')
  @Post('generate') generate(@Body() dto: GenerateSlotsDto) { return this.svc.generate(dto); }

  @UseGuards(JwtAuthGuard, RolesGuard) @Roles('student')
  @Post('hold') hold(@Body() dto: HoldDto, @Req() req) { return this.svc.hold(req.user.id, dto.slotId); }

  // ----- internal -----
  @UseGuards(InternalKeyGuard) @Post('internal/reserve') reserve(@Body() dto: ReserveDto) { return this.svc.reserve(dto); }
  @UseGuards(InternalKeyGuard) @Post('internal/confirm') confirm(@Body() dto: ConfirmDto) { return this.svc.confirm(dto.reservationId, dto.orderId); }
  @UseGuards(InternalKeyGuard) @HttpCode(200) @Post('internal/release') release(@Body() dto: ReleaseDto) { return this.svc.release(dto); }
}
