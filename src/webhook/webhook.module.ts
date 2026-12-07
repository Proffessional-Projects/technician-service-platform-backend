import { Module } from '@nestjs/common';
import { AwsSesService } from 'src/AWS/aws-ses.service';
import { DatabaseModule } from 'src/database/database.module';
import { NotificationModule } from 'src/notification/notification.module';
import { StripeModule } from 'src/stripe/stripe.module';

import { WebhookController } from './webhook.controller';
import { WebhookService } from './webhook.service';

@Module({
  imports: [DatabaseModule, NotificationModule, StripeModule.forRootAsync()],
  controllers: [WebhookController],
  providers: [WebhookService, AwsSesService],
})
export class WebhookModule {}
