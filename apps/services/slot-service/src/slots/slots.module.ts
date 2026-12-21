import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { SlotsController } from './slots.controller';
import { SlotsService } from './slots.service';
import { Reservation, ReservationSchema, Slot, SlotSchema } from './schemas/slot.schema';
import { RolesGuard } from '../common/roles.guard';

@Module({
  imports: [MongooseModule.forFeature([{ name: Slot.name, schema: SlotSchema }, { name: Reservation.name, schema: ReservationSchema }])],
  controllers: [SlotsController],
  providers: [SlotsService, RolesGuard],
})
export class SlotsModule {}
