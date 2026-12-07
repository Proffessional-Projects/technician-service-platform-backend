import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MailerModule } from '@nestjs-modules/mailer';

import { AwsSesService } from './aws-ses.service';

@Module({
  imports: [
    MailerModule.forRoot({
      transport: {
        SES: {
          accessKeyId: 'your-access-key-id',
          secretAccessKey: 'your-secret-access-key',
          region: 'your-region',
        },
      },
      defaults: {
        from: 'your-verified-email@example.com',
      },
    }),
  ],
  providers: [AwsSesService, ConfigService],
  exports: [AwsSesService],
})
export class AWSMailerModule {}
