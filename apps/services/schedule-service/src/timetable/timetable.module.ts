import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { TimetableController } from './timetable.controller';
import { TimetableService } from './timetable.service';
import { Timetable, TimetableSchema } from './schemas/timetable.schema';
import { RolesGuard } from '../common/roles.guard';

@Module({
  imports: [MongooseModule.forFeature([{ name: Timetable.name, schema: TimetableSchema }])],
  controllers: [TimetableController],
  providers: [TimetableService, RolesGuard],
})
export class TimetableModule {}
