import { Body, Controller, Delete, Get, Param, Patch, Post, Req, UseGuards, UseInterceptors } from '@nestjs/common';
import { MenuService } from './menu.service';
import { CreateCategoryDto, CreateItemDto, CrowdDto, LinesDto, SetStockDto, UpdateItemDto } from './dto/menu.dto';
import { JwtAuthGuard } from '../common/jwt-auth.guard';
import { RolesGuard } from '../common/roles.guard';
import { Roles } from '../common/roles.decorator';
import { InternalKeyGuard } from '../common/internal-key.guard';
import { ParseObjectIdPipe } from '../common/parse-object-id.pipe';
import { ResponseInterceptor } from '../common/response.interceptor';

@Controller('menu')
@UseInterceptors(ResponseInterceptor)
export class MenuController {
  constructor(private svc: MenuService) {}

  @Get('restaurant/:restaurantId')
  getMenu(@Param('restaurantId', ParseObjectIdPipe) id: string) { return this.svc.getMenu(id); }

  @UseGuards(JwtAuthGuard, RolesGuard) @Roles('restaurant', 'admin')
  @Post('categories') createCategory(@Body() dto: CreateCategoryDto, @Req() req) { return this.svc.createCategory(dto, req.user); }

  @UseGuards(JwtAuthGuard, RolesGuard) @Roles('restaurant', 'admin')
  @Post('items') createItem(@Body() dto: CreateItemDto, @Req() req) { return this.svc.createItem(dto, req.user); }

  @UseGuards(JwtAuthGuard, RolesGuard) @Roles('restaurant', 'admin')
  @Patch('items/:id') update(@Param('id', ParseObjectIdPipe) id: string, @Body() dto: UpdateItemDto, @Req() req) { return this.svc.updateItem(id, dto, req.user); }

  @UseGuards(JwtAuthGuard, RolesGuard) @Roles('restaurant', 'admin')
  @Patch('items/:id/stock') stock(@Param('id', ParseObjectIdPipe) id: string, @Body() dto: SetStockDto, @Req() req) { return this.svc.setStock(id, dto.stock, req.user); }

  @UseGuards(JwtAuthGuard, RolesGuard) @Roles('restaurant', 'admin')
  @Delete('items/:id') remove(@Param('id', ParseObjectIdPipe) id: string, @Req() req) { return this.svc.remove(id, req.user); }

  // ----- internal (blocked at the gateway) -----
  @UseGuards(InternalKeyGuard) @Post('internal/validate') validate(@Body() dto: LinesDto) { return this.svc.validate(dto.items); }
  @UseGuards(InternalKeyGuard) @Post('internal/decrement') decrement(@Body() dto: LinesDto) { return this.svc.decrement(dto.items); }
  @UseGuards(InternalKeyGuard) @Post('internal/restock') restock(@Body() dto: LinesDto) { return this.svc.restock(dto.items); }
  @UseGuards(InternalKeyGuard) @Post('internal/crowd') crowd(@Body() dto: CrowdDto) { return this.svc.emitCrowd(dto); }
}
