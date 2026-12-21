import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { HealthController } from './common/health.controller';
import { LoyaltyModule } from './loyalty/loyalty.module';

@Module({
  imports: [
    // Each microservice owns its own MongoDB database
    MongooseModule.forRoot(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/loyalty_db', { dbName: process.env.MONGO_DB || 'loyalty_db' }), // own database even when every service shares one Atlas URI
    LoyaltyModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
