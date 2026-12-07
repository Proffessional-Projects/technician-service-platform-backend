/* eslint-disable @typescript-eslint/no-explicit-any */
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { Provider } from '@prisma/client';
import { Request } from 'express';
import { Profile, Strategy } from 'passport-facebook';
import { Config } from 'src/constants/config';

@Injectable()
export class FacebookStrategy extends PassportStrategy(Strategy, 'facebook') {
  constructor(configService: ConfigService) {
    super({
      clientID: configService.get<string>(Config.FACEBOOK_CLIENT_ID),
      clientSecret: configService.get<string>(Config.FACEBOOK_CLIENT_SECRET),
      callbackURL: configService.get<string>(Config.FACEBOOK_AUTH_CALLBACK),
      scope: 'email',
      profileFields: ['emails', 'name'],
      passReqToCallback: true, // Pass the request object
    });
  }

  async authenticate(req: Request) {
    if (req.query.role) {
      // /auth
      return super.authenticate('facebook', {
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
    profile: Profile,
    done: (err: any, user: any, info?: any) => void,
  ): Promise<any> {
    const { name, emails, profileUrl } = profile;

    const user = {
      email: emails[0].value,
      fullName: `${name.givenName}  ${name.familyName}`,
      picture: profileUrl,
      accessToken,
      refreshToken,
      role: req.query.state ?? '',
      authProvider: Provider.FACEBOOK,
    };
    done(null, user);
  }
}
