import { INestApplication, RequestMethod, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpAdapterHost } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { DatabaseExceptionFilter } from './common/database-exception.filter';
import type { Env } from './config/env';

/** HTTP configuration shared by the server and the end-to-end tests. */
export function configureApp(app: INestApplication) {
  const config = app.get<ConfigService<Env, true>>(ConfigService);
  const origins = config.get('CORS_ORIGINS', { infer: true }).split(',').filter(Boolean);

  app.use(helmet());
  app.setGlobalPrefix('api/v1', {
    exclude: [
      { path: '/', method: RequestMethod.GET },
      { path: 'landing-assets/:file', method: RequestMethod.GET },
      { path: '.well-known/oauth-protected-resource/api/v1/mcp', method: RequestMethod.GET },
      { path: '.well-known/oauth-authorization-server/api/v1/mcp', method: RequestMethod.GET },
    ],
  });
  if (origins.length) app.enableCors({ origin: origins });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  app.useGlobalFilters(new DatabaseExceptionFilter(app.get(HttpAdapterHost).httpAdapter));
  app.enableShutdownHooks();

  if (config.get('SWAGGER_ENABLED', { infer: true }) === 'true') {
    const document = new DocumentBuilder()
      .setTitle('Timo API')
      .setDescription('Productivity and digital wellbeing API')
      .setVersion('1.0')
      .addBearerAuth()
      .addApiKey({ type: 'apiKey', name: 'x-admin-key', in: 'header' }, 'admin-key')
      .build();
    SwaggerModule.setup('docs', app, () => SwaggerModule.createDocument(app, document), {
      jsonDocumentUrl: 'docs/openapi.json',
    });
  }
}
