import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { MenuController } from './menu.controller';
import { MenuStreamController } from './menu-stream.controller';
import { MenuService } from './menu.service';
import { MenuEventsService } from './menu-events.service';
import { Category, CategorySchema, Item, ItemSchema } from './schemas/menu.schema';
import { RolesGuard } from '../common/roles.guard';

@Module({
  imports: [MongooseModule.forFeature([{ name: Category.name, schema: CategorySchema }, { name: Item.name, schema: ItemSchema }])],
  controllers: [MenuController, MenuStreamController],
  providers: [MenuService, MenuEventsService, RolesGuard],
})
export class MenuModule {}
