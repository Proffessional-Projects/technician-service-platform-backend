import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { OAuth2Client } from 'google-auth-library';
import { AuthController } from 'src/auth/auth.controller';
import { AuthService } from 'src/auth/auth.service';
import { OtpService } from 'src/auth/otp.service';
import { AwsSesService } from 'src/AWS/aws-ses.service';
import { Config } from 'src/constants/config';
import { DatabaseModule } from 'src/database/database.module';
import { FacebookStrategy } from 'src/Facebook/facebook.strategy';
import { GoogleStrategy } from 'src/Google/google.strategy';
import { JwtServiceLocal } from 'src/JWT/jwt.service';
import { JwtStrategy } from 'src/JWT/strategies/jwt.strategy';
import { JwtRefreshStrategy } from 'src/JWT/strategies/jwt-refersh.strategy';
import { UsersService } from 'src/users/users.service';
import { PaginationService } from 'src/utils/pagination';

import { LocalStrategy } from '../JWT/strategies/local.strategy';

@Module({
  imports: [
    DatabaseModule,
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        return {
          secret: configService.get<string>(Config.JWT_SECRET),
        };
      },
    }),
  ],
  controllers: [AuthController],
  providers: [
    OAuth2Client,
    AuthService,
    OtpService,
    UsersService,
    AwsSesService,
    LocalStrategy,
    JwtStrategy,
    JwtRefreshStrategy,
    JwtServiceLocal,
    GoogleStrategy,
    FacebookStrategy,
    PaginationService,
    ConfigService,
  ],
  exports: [AuthService], // Export AuthService
})
export class AuthModule {}
