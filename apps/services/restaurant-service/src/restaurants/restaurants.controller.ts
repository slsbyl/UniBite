import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Query, Req, UseGuards, UseInterceptors, DefaultValuePipe } from '@nestjs/common';
import { RestaurantsService } from './restaurants.service';
import { CreateRestaurantDto, SetLoadDto, SetOpenDto, UpdateRestaurantDto } from './dto/restaurant.dto';
import { JwtAuthGuard } from '../common/jwt-auth.guard';
import { RolesGuard } from '../common/roles.guard';
import { Roles } from '../common/roles.decorator';
import { InternalKeyGuard } from '../common/internal-key.guard';
import { ParseObjectIdPipe } from '../common/parse-object-id.pipe';
import { ResponseInterceptor } from '../common/response.interceptor';

@Controller('restaurants')
@UseInterceptors(ResponseInterceptor)
export class RestaurantsController {
  constructor(private svc: RestaurantsService) {}

  @Get() findAll() { return this.svc.findAll(); }

  @Get('break-mode')
  breakMode(@Query('minutes', new DefaultValuePipe(30), ParseIntPipe) minutes: number) { return this.svc.breakMode(minutes); }

  // Integration: my data + review-service (Salsabyl) + promotion-service (Safa), fetched by this service
  @Get(':id/profile') profile(@Param('id', ParseObjectIdPipe) id: string) { return this.svc.profile(id); }

  @Get(':id') findOne(@Param('id', ParseObjectIdPipe) id: string) { return this.svc.findOne(id); }

  @UseGuards(JwtAuthGuard, RolesGuard) @Roles('admin')
  @Post() create(@Body() dto: CreateRestaurantDto) { return this.svc.create(dto); }

  @UseGuards(JwtAuthGuard, RolesGuard) @Roles('restaurant', 'admin')
  @Patch(':id') update(@Param('id', ParseObjectIdPipe) id: string, @Body() dto: UpdateRestaurantDto, @Req() req) {
    return this.svc.update(id, dto, req.user);
  }

  @UseGuards(JwtAuthGuard, RolesGuard) @Roles('restaurant', 'admin')
  @Patch(':id/open') setOpen(@Param('id', ParseObjectIdPipe) id: string, @Body() dto: SetOpenDto, @Req() req) {
    return this.svc.setOpen(id, dto.isOpen, req.user);
  }

  @UseGuards(InternalKeyGuard)
  @Post('internal/:id/load') setLoad(@Param('id', ParseObjectIdPipe) id: string, @Body() dto: SetLoadDto) {
    return this.svc.setLoad(id, dto.activeOrders);
  }
}
