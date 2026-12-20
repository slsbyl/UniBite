import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { HealthController } from './common/health.controller';
import { ReviewsModule } from './reviews/reviews.module';

@Module({
  imports: [
    // Each microservice owns its own MongoDB database
    MongooseModule.forRoot(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/reviews_db', { dbName: process.env.MONGO_DB || 'reviews_db' }), // own database even when every service shares one Atlas URI
    ReviewsModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
