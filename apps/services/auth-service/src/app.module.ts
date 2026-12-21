import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { HealthController } from './common/health.controller';
import { AuthModule } from './auth/auth.module';

@Module({
  imports: [
    // Each microservice owns its own MongoDB database
    MongooseModule.forRoot(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/users_db', { dbName: process.env.MONGO_DB || 'users_db' }), // own database even when every service shares one Atlas URI
    AuthModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
