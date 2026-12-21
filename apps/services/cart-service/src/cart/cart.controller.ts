import { Body, Controller, Delete, Get, Param, Patch, Post, Req, UseGuards, UseInterceptors } from '@nestjs/common';
import { CartService } from './cart.service';
import { AddItemDto, CreateGroupDto, SetGroupItemsDto, UpdateQtyDto } from './dto/cart.dto';
import { JwtAuthGuard } from '../common/jwt-auth.guard';
import { RolesGuard } from '../common/roles.guard';
import { Roles } from '../common/roles.decorator';
import { InternalKeyGuard } from '../common/internal-key.guard';
import { ParseObjectIdPipe } from '../common/parse-object-id.pipe';
import { ResponseInterceptor } from '../common/response.interceptor';

@Controller('cart')
@UseInterceptors(ResponseInterceptor)
export class CartController {
  constructor(private svc: CartService) {}

  // ---- personal cart ----
  @UseGuards(JwtAuthGuard, RolesGuard) @Roles('student')
  @Get() get(@Req() req) { return this.svc.getCart(req.user.id); }

  @UseGuards(JwtAuthGuard, RolesGuard) @Roles('student')
  @Post('items') add(@Req() req, @Body() dto: AddItemDto) { return this.svc.addItem(req.user.id, dto); }

  @UseGuards(JwtAuthGuard, RolesGuard) @Roles('student')
  @Patch('items/:itemId') qty(@Req() req, @Param('itemId', ParseObjectIdPipe) itemId: string, @Body() dto: UpdateQtyDto) {
    return this.svc.setQty(req.user.id, itemId, dto.qty);
  }

  @UseGuards(JwtAuthGuard, RolesGuard) @Roles('student')
  @Delete() clear(@Req() req) { return this.svc.clear(req.user.id); }

  // ---- group cart ----
  @UseGuards(JwtAuthGuard, RolesGuard) @Roles('student')
  @Post('group') createGroup(@Req() req, @Body() dto: CreateGroupDto) { return this.svc.createGroup(req.user, dto.restaurantId); }

  @UseGuards(JwtAuthGuard, RolesGuard) @Roles('student')
  @Get('group/:code') group(@Param('code') code: string) { return this.svc.getGroup(code); }

  @UseGuards(JwtAuthGuard, RolesGuard) @Roles('student')
  @Post('group/:code/join') join(@Req() req, @Param('code') code: string) { return this.svc.joinGroup(code, req.user); }

  @UseGuards(JwtAuthGuard, RolesGuard) @Roles('student')
  @Post('group/:code/items') setItems(@Req() req, @Param('code') code: string, @Body() dto: SetGroupItemsDto) {
    return this.svc.setMyItems(code, req.user, dto.items);
  }

  @UseGuards(JwtAuthGuard, RolesGuard) @Roles('student')
  @Post('group/:code/lock') lock(@Req() req, @Param('code') code: string) { return this.svc.lock(code, req.user); }

  // ---- internal ----
  @UseGuards(InternalKeyGuard) @Get('internal/group/:code') iGroup(@Param('code') code: string) { return this.svc.internalGroup(code); }
  @UseGuards(InternalKeyGuard) @Post('internal/group/:code/ordered') iOrdered(@Param('code') code: string) { return this.svc.internalMarkOrdered(code); }
  @UseGuards(InternalKeyGuard) @Delete('internal/user/:userId') iClear(@Param('userId') userId: string) { return this.svc.clear(userId); }
}
