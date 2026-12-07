/* eslint-disable @typescript-eslint/no-explicit-any */
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { Provider } from '@prisma/client';
import { Request } from 'express';
import { Strategy, VerifyCallback } from 'passport-google-oauth20';
import { Config } from 'src/constants/config';

@Injectable()
export class GoogleStrategy extends PassportStrategy(Strategy, 'google') {
  constructor(configService: ConfigService) {
    super({
      clientID: configService.get<string>(Config.GOOGLE_CLIENT_ID),
      clientSecret: configService.get<string>(Config.GOOGLE_CLIENT_SECRET),
      callbackURL: configService.get<string>(Config.GOOGLE_AUTH_CALLBACK),
      scope: ['email', 'profile'],
      passReqToCallback: true,
    });
  }

  async authenticate(req: Request) {
    if (req.query.role) {
      // /auth
      return super.authenticate('google', {
        state: req.query.role,
      });
    }
    // /auth/callback
    return super.authenticate(req);
  }

  async validate(
    req: Request,
    accessToken: string,
    refreshToken: string,
    profile: any,
    done: VerifyCallback,
  ): Promise<any> {
    const { name, emails, photos } = profile;

    const user = {
      email: emails[0].value,
      fullName: `${name.givenName}  ${name.familyName}`,
      picture: photos[0].value,
      accessToken,
      refreshToken,
      role: req.query.state ?? '',
      authProvider: Provider.GOOGLE,
    };
    done(null, user);
  }
}
