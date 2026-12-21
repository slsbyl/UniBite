import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { CartController } from './cart.controller';
import { CartService } from './cart.service';
import { Cart, CartSchema, GroupCart, GroupCartSchema } from './schemas/cart.schema';
import { RolesGuard } from '../common/roles.guard';

@Module({
  imports: [MongooseModule.forFeature([{ name: Cart.name, schema: CartSchema }, { name: GroupCart.name, schema: GroupCartSchema }])],
  controllers: [CartController],
  providers: [CartService, RolesGuard],
})
export class CartModule {}
