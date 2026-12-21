import { Body, Controller, Get, Put, Query, Req, UseGuards, UseInterceptors } from '@nestjs/common';
import { TimetableService } from './timetable.service';
import { SaveTimetableDto } from './dto/timetable.dto';
import { JwtAuthGuard } from '../common/jwt-auth.guard';
import { RolesGuard } from '../common/roles.guard';
import { Roles } from '../common/roles.decorator';
import { ResponseInterceptor } from '../common/response.interceptor';
import { ParseObjectIdPipe } from '../common/parse-object-id.pipe';

@Controller('schedule')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('student')
@UseInterceptors(ResponseInterceptor)
export class TimetableController {
  constructor(private svc: TimetableService) {}

  @Put() save(@Req() req, @Body() dto: SaveTimetableDto) { return this.svc.save(req.user.id, dto); }
  @Get() get(@Req() req) { return this.svc.get(req.user.id); }

  @Get('next-break')
  nextBreak(@Req() req, @Query('now') now?: string, @Query('day') day?: string) {
    return this.svc.nextBreak(req.user.id, now, day !== undefined ? Number(day) : undefined);
  }

  @Get('suggest-slot')
  suggest(
    @Req() req,
    @Query('restaurantId', ParseObjectIdPipe) rid: string, // Pipe (custom): rejects malformed ids with 400
    @Query('now') now?: string,
    @Query('day') day?: string,
  ) {
    return this.svc.suggestSlot(req.user.id, rid, now, day !== undefined ? Number(day) : undefined);
  }
}
