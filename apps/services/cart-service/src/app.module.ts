import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { HealthController } from './common/health.controller';
import { CartModule } from './cart/cart.module';

@Module({
  imports: [
    // Each microservice owns its own MongoDB database
    MongooseModule.forRoot(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/cart_db', { dbName: process.env.MONGO_DB || 'cart_db' }), // own database even when every service shares one Atlas URI
    CartModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
