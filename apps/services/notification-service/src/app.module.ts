import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { HealthController } from './common/health.controller';
import { NotificationsModule } from './notifications/notifications.module';

@Module({
  imports: [
    // Each microservice owns its own MongoDB database
    MongooseModule.forRoot(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/notifications_db', { dbName: process.env.MONGO_DB || 'notifications_db' }), // own database even when every service shares one Atlas URI
    NotificationsModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
