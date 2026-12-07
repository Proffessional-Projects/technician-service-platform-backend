import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as AWS from 'aws-sdk';
import { SendEmailRequest } from 'aws-sdk/clients/ses';

import { Config } from '../constants/config';

@Injectable()
export class AwsSesService {
  private ses: AWS.SES;
  constructor(private readonly configService: ConfigService) {
    AWS.config.update({
      region: this.configService.get<string>(Config.AWS_REGION), // e.g., 'us-east-1'
      accessKeyId: this.configService.get<string>(Config.AWS_ACCESS_KEY),
      secretAccessKey: this.configService.get<string>(Config.AWS_SECRET_KEY),
    });
    this.ses = new AWS.SES({
      apiVersion: this.configService.get<string>(Config.AWS_VERSION),
    });
  }

  async sendEmail(
    to: string,
    subject: string,
    body: string,
    isHtmlBody: boolean = false,
  ): Promise<AWS.SES.SendEmailResponse> {
    const params: SendEmailRequest = {
      Source: this.configService.get<string>(Config.SES_SOURCE_EMAIL),
      Destination: {
        ToAddresses: [to],
      },
      Message: {
        Body: {
          ...(!isHtmlBody && { Text: { Charset: 'UTF-8', Data: body } }),
          ...(isHtmlBody && { Html: { Charset: 'UTF-8', Data: body } }),
        },
        Subject: {
          Charset: 'UTF-8',
          Data: subject,
        },
      },
    };

    return this.ses.sendEmail(params).promise();
  }
}
