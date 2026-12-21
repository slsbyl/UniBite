import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ScheduleModule } from '@nestjs/schedule';
import { HealthController } from './common/health.controller';
import { OrdersModule } from './orders/orders.module';

@Module({
  imports: [
    // Each microservice owns its own MongoDB database
    MongooseModule.forRoot(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/orders_db', { dbName: process.env.MONGO_DB || 'orders_db' }), // own database even when every service shares one Atlas URI
    ScheduleModule.forRoot(),
    OrdersModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
