import 'dotenv/config';
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { createProxyMiddleware } from 'http-proxy-middleware';
import { AppModule } from './app.module';
import { ROUTES } from './routes';
import { authMiddleware, blockInternal, rateLimit } from './gateway.middleware';
import { corsOrigin } from './cors';

async function bootstrap() {
  // bodyParser disabled: the gateway streams request bodies straight to the services
  const app = await NestFactory.create(AppModule, { bodyParser: false });
  const origins = process.env.CORS_ORIGIN;
  app.enableCors({ origin: corsOrigin(origins) }); // see cors.ts

  app.use('/api', rateLimit, blockInternal, authMiddleware);
  for (const [prefix, target] of Object.entries(ROUTES)) {
    app.use(
      createProxyMiddleware({
        target,
        changeOrigin: true,
        pathFilter: prefix,
        pathRewrite: { '^/api': '' },
        proxyTimeout: 60_000,
        on: { error: (err, _req, res: any) => { if (!res.headersSent) res.writeHead(502, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ statusCode: 502, message: `Service unavailable (${prefix})` })); } },
      }),
    );
  }
  const port = Number(process.env.PORT) || 4000;
  await app.listen(port, '0.0.0.0');
  console.log('api-gateway listening on :' + port);
}
bootstrap();
