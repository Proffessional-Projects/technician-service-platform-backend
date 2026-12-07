import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { Config } from 'src/constants/config';
import { DatabaseModule } from 'src/database/database.module';
import { UsersService } from 'src/users/users.service';
import { PaginationService } from 'src/utils/pagination';

import { StripeController } from './stripe.controller';
import { StripeService } from './stripe.service';

@Module({})
export class StripeModule {
  static forRootAsync() {
    return {
      module: StripeModule,
      controllers: [StripeController],
      imports: [DatabaseModule, ConfigModule.forRoot()],
      providers: [
        StripeService,
        UsersService,
        PaginationService,
        {
          provide: 'STRIPE_API_KEY',
          useFactory: async (configService: ConfigService) =>
            configService.get(Config.STRIPE_API_KEY),
          inject: [ConfigService],
        },
      ],
      exports: [StripeService],
    };
  }
}
