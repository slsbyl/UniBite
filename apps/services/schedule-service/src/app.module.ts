import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { HealthController } from './common/health.controller';
import { TimetableModule } from './timetable/timetable.module';

@Module({
  imports: [
    // Each microservice owns its own MongoDB database
    MongooseModule.forRoot(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/schedule_db', { dbName: process.env.MONGO_DB || 'schedule_db' }), // own database even when every service shares one Atlas URI
    TimetableModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
