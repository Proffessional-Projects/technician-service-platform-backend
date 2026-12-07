import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { RedisService } from './redis.service';

@Module({
  controllers: [],
  providers: [RedisService, ConfigService],
  exports: [RedisService],
})
export class RedisModule {}
