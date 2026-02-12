/* eslint-disable import/newline-after-import */
/* eslint-disable import/first */
// global config for template dir
require('dotenv').config();
process.env.TEMPLATE_DIR = `${__dirname}/../templates`;

import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { ConfigService } from '@nestjs/config';
import { Cluster } from './cluster';
import { AppModule } from './app.module';
import { renderFile } from './kernel/helpers/view.helper';
import { RedisIoAdapter } from './modules/socket/redis-io.adapter';
import { HttpExceptionLogFilter } from './modules/logger/http-exception-log.filter';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const httpAdapter = app.getHttpAdapter();
  // TODO - config for domain
  app.enableCors();
  app.useGlobalPipes(new ValidationPipe({
    transform: true,
    transformOptions: {
      enableImplicitConversion: true
    }
  }));
  app.useGlobalFilters(new HttpExceptionLogFilter(httpAdapter));
  app.engine('html', renderFile);
  app.set('view engine', 'html');
  // socket io redis - for chat
  const configService = app.get(ConfigService);
  const redisIoAdapter = new RedisIoAdapter(app);
  await redisIoAdapter.connectToRedis(configService.get('redis'));
  app.useWebSocketAdapter(redisIoAdapter);
  await app.listen(process.env.HTTP_PORT, () => {
    // eslint-disable-next-line no-console
    console.log(`Server listen on port ${process.env.HTTP_PORT}`);
  });
}

if (process.env.CLUSTER_MODE === 'true') {
  Cluster.register(parseInt(process.env.CLUSTER_NUM || '1', 10), bootstrap);
} else {
  bootstrap();
}
