import * as app from './app';
import * as file from './file';
import * as email from './email';
import * as image from './image';
import * as s3 from './s3';
import * as agora from './agora';
import redis from './redis';
import queue from './queue';

export default () => ({
  app,
  file,
  email,
  image,
  s3,
  agora,
  queue,
  redis
});
