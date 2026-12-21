import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ScheduleModule } from '@nestjs/schedule';
import { HealthController } from './common/health.controller';
import { SlotsModule } from './slots/slots.module';

@Module({
  imports: [
    // Each microservice owns its own MongoDB database
    MongooseModule.forRoot(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/slots_db', { dbName: process.env.MONGO_DB || 'slots_db' }), // own database even when every service shares one Atlas URI
    ScheduleModule.forRoot(),
    SlotsModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
