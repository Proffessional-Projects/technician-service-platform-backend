import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AccessType } from '@prisma/client';
import * as OTPAuth from 'otpauth';
import { Config } from 'src/constants/config';
import { OTP_ERROR } from 'src/constants/errors/otp';
import { DatabaseService } from 'src/database/database.service';
import { OTP_VERIFY_TYPE } from 'src/types/otp';
import { SerializeHttpResponse } from 'src/utils/serializer';

@Injectable()
export class OtpService {
  private readonly logger = new Logger(OtpService.name);

  constructor(
    private readonly databaseService: DatabaseService,
    private readonly configService: ConfigService,
  ) {}

  private createTotpInstance(email: string) {
    return new OTPAuth.TOTP({
      issuer: this.configService.get<string>(Config.ISSUER),
      label: email,
      algorithm: 'SHA1',
      digits: 4,
      period: 60,
      secret: this.configService.get<string>(Config.OTP_SECRET),
    });
  }

  async generateOTP(email: string, userId: string, accessType: AccessType) {
    const totp = this.createTotpInstance(email);
    const otp = totp.generate();

    const otpRes = await this.databaseService.oTP.findFirst({
      where: { userId: userId, accessType: accessType },
    });
    if (otpRes) {
      // Update OTP in the database
      return await this.databaseService.oTP.update({
        where: { id: otpRes.id },
        data: { otp: otp, expiresAt: new Date(Date.now() + 1 * 60 * 1000) },
      });
    }
    // Save OTP in the database
    return await this.databaseService.oTP.create({
      data: {
        userId,
        otp,
        accessType,
        expiresAt: new Date(Date.now() + 1 * 60 * 1000 /* 1 minute */),
      },
    });
  }

  async validateOTP(payload: OTP_VERIFY_TYPE, accessType: AccessType) {
    const otpRecord = await this.databaseService.oTP.findFirst({
      where: {
        userId: payload.userId,
        otp: payload.otp,
        accessType: accessType,
      },
    });
    if (!otpRecord) {
      return SerializeHttpResponse(null, HttpStatus.BAD_REQUEST, OTP_ERROR.INVALID_OTP);
    }

    try {
      const totp = this.createTotpInstance(payload.email);
      const isValid = totp.validate({ token: payload.otp, window: 1 });

      if (isValid !== null) {
        // Delete OTP record
        await this.databaseService.oTP.delete({
          where: {
            id: otpRecord.id, // Use the id of the OTP record to delete it
          },
        });
        return true;
      }
    } catch (err) {
      this.logger.error(err);
      return SerializeHttpResponse(null, HttpStatus.INTERNAL_SERVER_ERROR, OTP_ERROR.VERIFIED_OTP);
    }
    return SerializeHttpResponse(null, HttpStatus.BAD_REQUEST, OTP_ERROR.OTP_EXPIRED);
  }
}
