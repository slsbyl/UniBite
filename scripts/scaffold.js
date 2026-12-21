// Generates the boilerplate shared by every NestJS service (package.json, tsconfig, main.ts, app.module.ts, common/*).
// Feature code (controllers/services/schemas) is hand-written inside each service's src/<feature> folder.
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const tpl = path.join(__dirname, 'templates', 'common');

const BASE = {
  '@nestjs/common': '^10.4.0', '@nestjs/core': '^10.4.0', '@nestjs/platform-express': '^10.4.0',
  '@nestjs/mongoose': '^10.0.10', '@nestjs/mapped-types': '^2.0.5', mongoose: '^8.5.0',
  'class-validator': '^0.14.1', 'class-transformer': '^0.5.1', 'reflect-metadata': '^0.2.2', rxjs: '^7.8.1',
  jsonwebtoken: '^9.0.2', axios: '^1.7.2', dotenv: '^16.4.5',
};
const SCHEDULE = { '@nestjs/schedule': '^4.1.0' };
const WS = { '@nestjs/websockets': '^10.4.0', '@nestjs/platform-socket.io': '^10.4.0', 'socket.io': '^4.7.5' };

const services = [
  { name: 'auth-service', port: 4001, db: 'users_db', modules: [['AuthModule', './auth/auth.module']], deps: { bcryptjs: '^2.4.3' } },
  { name: 'restaurant-service', port: 4002, db: 'restaurants_db', modules: [['RestaurantsModule', './restaurants/restaurants.module']] },
  { name: 'menu-service', port: 4003, db: 'menu_db', modules: [['MenuModule', './menu/menu.module']] },
  { name: 'cart-service', port: 4004, db: 'cart_db', modules: [['CartModule', './cart/cart.module']] },
  { name: 'order-service', port: 4005, db: 'orders_db', modules: [['OrdersModule', './orders/orders.module']], schedule: true, deps: { ...WS } },
  { name: 'slot-service', port: 4006, db: 'slots_db', modules: [['SlotsModule', './slots/slots.module']], schedule: true },
  { name: 'schedule-service', port: 4007, db: 'schedule_db', modules: [['TimetableModule', './timetable/timetable.module']] },
  { name: 'loyalty-service', port: 4008, db: 'loyalty_db', modules: [['LoyaltyModule', './loyalty/loyalty.module']] },
  { name: 'promotion-service', port: 4009, db: 'promotions_db', modules: [['PromotionsModule', './promotions/promotions.module']] },
  { name: 'notification-service', port: 4010, db: 'notifications_db', modules: [['NotificationsModule', './notifications/notifications.module']] },
  { name: 'review-service', port: 4011, db: 'reviews_db', modules: [['ReviewsModule', './reviews/reviews.module']] },
];

const write = (p, c) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, c); };

const tsconfig = JSON.stringify({
  compilerOptions: {
    module: 'commonjs', target: 'ES2021', declaration: false, removeComments: true,
    emitDecoratorMetadata: true, experimentalDecorators: true, allowSyntheticDefaultImports: true, esModuleInterop: true,
    sourceMap: false, outDir: './dist', rootDir: './src', incremental: false, skipLibCheck: true,
    strict: false, strictNullChecks: false, noImplicitAny: false,
  },
  include: ['src/**/*'],
}, null, 2);

for (const s of services) {
  const dir = path.join(root, 'apps', 'services', s.name);
  const deps = { ...BASE, ...(s.schedule ? SCHEDULE : {}), ...(s.deps || {}) };
  write(path.join(dir, 'package.json'), JSON.stringify({
    name: `@unibite/${s.name}`, version: '1.0.0', private: true,
    scripts: { build: 'tsc -p tsconfig.json', start: 'node dist/main.js', dev: 'ts-node-dev --respawn --transpile-only src/main.ts' },
    dependencies: deps,
  }, null, 2));
  write(path.join(dir, 'tsconfig.json'), tsconfig);
  write(path.join(dir, '.env.example'), `PORT=${s.port}\nSERVICE_NAME=${s.name}\nMONGO_URI=mongodb://127.0.0.1:27017/${s.db}\nJWT_SECRET=change-me\nINTERNAL_KEY=change-me-internal\n`);

}
for (const s of services) {
  const dir = path.join(root, 'apps', 'services', s.name);
  fs.mkdirSync(path.join(dir, 'src', 'common'), { recursive: true });
  for (const f of fs.readdirSync(tpl)) fs.copyFileSync(path.join(tpl, f), path.join(dir, 'src', 'common', f));

  write(path.join(dir, 'src', 'main.ts'), `import 'dotenv/config';
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module';
import { corsOrigin } from './common/cors';

async function bootstrap() {
  process.env.SERVICE_NAME = process.env.SERVICE_NAME || '${s.name}';
  const app = await NestFactory.create(AppModule, { rawBody: true });
  const origins = process.env.CORS_ORIGIN;
  app.enableCors({ origin: corsOrigin(origins) }); // see cors.ts
  // Pipe: validates every DTO (class-validator) and strips unknown fields
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  const port = Number(process.env.PORT) || ${s.port};
  await app.listen(port, '0.0.0.0');
  console.log('${s.name} listening on :' + port);
}
bootstrap();
`);
  const imports = s.modules.map(([c, p]) => `import { ${c} } from '${p}';`).join('\n');
  write(path.join(dir, 'src', 'app.module.ts'), `import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
${s.schedule ? "import { ScheduleModule } from '@nestjs/schedule';\n" : ''}import { HealthController } from './common/health.controller';
${imports}

@Module({
  imports: [
    // Each microservice owns its own MongoDB database
    MongooseModule.forRoot(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/${s.db}', { dbName: process.env.MONGO_DB || '${s.db}' }), // own database even when every service shares one Atlas URI
${s.schedule ? '    ScheduleModule.forRoot(),\n' : ''}    ${s.modules.map(m => m[0]).join(', ')},
  ],
  controllers: [HealthController],
})
export class AppModule {}
`);
}
fs.writeFileSync(path.join(root, 'scripts', 'services.json'), JSON.stringify(services.map(({ name, port, db }) => ({ name, port, db })), null, 2));
console.log('scaffolded', services.length, 'services');
