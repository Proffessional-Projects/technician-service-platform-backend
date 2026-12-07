import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import * as bodyParser from 'body-parser';
import cookieParser from 'cookie-parser';
import { join } from 'path';

import { AppModule } from './app.module';
import { PrismaErrorInterceptor } from './common/interceptors/prisma-error.interceptor';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.enableCors({
    origin: true,
    credentials: true,
  });
  app.setGlobalPrefix('api/v1');
  const config = new DocumentBuilder()
    .setTitle('Equipment Daddy')
    .setDescription('Equipment Daddy Server API Documentation')
    .setVersion('1.0')
    .addBearerAuth()
    .addCookieAuth('token', { type: 'apiKey', in: 'cookie' })
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup(process.env.DOC_PATH, app, document, {
    swaggerOptions: {
      persistAuthorization: true,
      docExpansion: 'none',
      tagsSorter: 'alpha',
    },
  });
  app.use(cookieParser());
  app.useGlobalPipes(
    new ValidationPipe({
      transformOptions: { enableImplicitConversion: true },
      whitelist: true,
      transform: true,
    }),
  );

  app.use('/api/v1/webhook', bodyParser.raw({ type: 'application/json', limit: '10mb' }));
  app.use(bodyParser.urlencoded({ extended: true }));
  app.use(bodyParser.json());
  app.useStaticAssets(join(__dirname, '..', 'uploads'));
  app.useGlobalInterceptors(new PrismaErrorInterceptor());
  await app.listen(process.env.PORT ?? 3000, () =>
    Logger.log(`Server is running on http://localhost:${process.env.PORT ?? 3000}`, 'Bootstrap'),
  );
}
bootstrap();
