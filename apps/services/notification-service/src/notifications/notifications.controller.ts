import { Body, Controller, DefaultValuePipe, Get, Param, ParseIntPipe, Patch, Post, Query, Req, UseGuards, UseInterceptors } from '@nestjs/common';
import { NotificationsService } from './notifications.service';
import { CreateNotificationDto } from './dto/notification.dto';
import { JwtAuthGuard } from '../common/jwt-auth.guard';
import { InternalKeyGuard } from '../common/internal-key.guard';
import { ParseObjectIdPipe } from '../common/parse-object-id.pipe';
import { ResponseInterceptor } from '../common/response.interceptor';

@Controller('notifications')
@UseInterceptors(ResponseInterceptor)
export class NotificationsController {
  constructor(private svc: NotificationsService) {}

  @UseGuards(JwtAuthGuard) @Get('unread') unread(@Req() req, @Query('since') since?: string) { return this.svc.unread(req.user.id, since); }

  @UseGuards(JwtAuthGuard)
  @Get() list(@Req() req, @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number, @Query('limit', new DefaultValuePipe(20), ParseIntPipe) limit: number) {
    // DefaultValuePipe fills a missing page/limit, ParseIntPipe rejects non-integers (400); clamp to page >= 1, limit 1..50
    return this.svc.list(req.user.id, Math.max(page, 1), Math.min(Math.max(limit, 1), 50));
  }

  @UseGuards(JwtAuthGuard) @Patch('read-all') readAll(@Req() req) { return this.svc.readAll(req.user.id); }
  @UseGuards(JwtAuthGuard) @Patch(':id/read') read(@Param('id', ParseObjectIdPipe) id: string, @Req() req) { return this.svc.markRead(id, req.user.id); }

  @UseGuards(InternalKeyGuard) @Post('internal') create(@Body() dto: CreateNotificationDto) { return this.svc.create(dto); }
}
