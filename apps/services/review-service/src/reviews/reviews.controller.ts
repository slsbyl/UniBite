import { Body, Controller, Delete, Get, Param, Post, Req, UseGuards, UseInterceptors } from '@nestjs/common';
import { ReviewsService } from './reviews.service';
import { CreateReviewDto, ReplyDto } from './dto/review.dto';
import { JwtAuthGuard } from '../common/jwt-auth.guard';
import { RolesGuard } from '../common/roles.guard';
import { Roles } from '../common/roles.decorator';
import { ParseObjectIdPipe } from '../common/parse-object-id.pipe';
import { ResponseInterceptor } from '../common/response.interceptor';

@Controller('reviews')
@UseInterceptors(ResponseInterceptor)
export class ReviewsController {
  constructor(private svc: ReviewsService) {}

  @UseGuards(JwtAuthGuard, RolesGuard) @Roles('student')
  @Post() create(@Body() dto: CreateReviewDto, @Req() req) { return this.svc.create(dto, req.user); }

  @UseGuards(JwtAuthGuard, RolesGuard) @Roles('student')
  @Get('order/:orderId') byOrder(@Param('orderId', ParseObjectIdPipe) id: string, @Req() req) { return this.svc.byOrder(id, req.user.id); }

  @Get('top-rated') top() { return this.svc.topRated(); }
  @Get('top-items') topItems() { return this.svc.topItems(); }
  @Get('restaurant/:id') byRestaurant(@Param('id', ParseObjectIdPipe) id: string) { return this.svc.byRestaurant(id); }
  @Get('restaurant/:id/summary') summary(@Param('id', ParseObjectIdPipe) id: string) { return this.svc.summary(id); }

  @UseGuards(JwtAuthGuard, RolesGuard) @Roles('restaurant', 'admin')
  @Post(':id/reply') reply(@Param('id', ParseObjectIdPipe) id: string, @Body() dto: ReplyDto, @Req() req) { return this.svc.reply(id, dto.reply, req.user); }

  @UseGuards(JwtAuthGuard, RolesGuard) @Roles('admin')
  @Delete(':id') remove(@Param('id', ParseObjectIdPipe) id: string) { return this.svc.remove(id); }
}
