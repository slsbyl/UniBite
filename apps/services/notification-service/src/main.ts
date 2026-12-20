import 'dotenv/config';
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module';
import { corsOrigin } from './common/cors';

async function bootstrap() {
  process.env.SERVICE_NAME = process.env.SERVICE_NAME || 'notification-service';
  const app = await NestFactory.create(AppModule, { rawBody: true });
  const origins = process.env.CORS_ORIGIN;
  app.enableCors({ origin: corsOrigin(origins) }); // see cors.ts
  // Pipe: validates every DTO (class-validator) and strips unknown fields
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  const port = Number(process.env.PORT) || 4010;
  await app.listen(port, '0.0.0.0');
  console.log('notification-service listening on :' + port);
}
bootstrap();
