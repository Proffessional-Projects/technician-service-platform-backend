import { HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import dayjs from 'dayjs';
import { Request } from 'express';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { AuthService } from 'src/auth/auth.service';
import { Config } from 'src/constants/config';
import { AUTH_ERRORS } from 'src/constants/errors/auth';
import { JwtFactory } from 'src/JWT/jwt.factory';
import { SerializeHttpResponse } from 'src/utils/serializer';

@Injectable()
export class JwtRefreshStrategy extends PassportStrategy(Strategy, 'jwt-refresh') {
  constructor(
    configService: ConfigService,
    private readonly authService: AuthService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([
        ExtractJwt.fromAuthHeaderAsBearerToken(),
        (req) => req.cookies?.refresh,
      ]),
      ignoreExpiration: true,
      secretOrKey: configService.get<string>(Config.JWT_REFRESH_SECRET),
      passReqToCallback: true,
    });
  }

  async validate(req: Request, payload: JwtFactory) {
    // since jwt exp is expressed in seconds
    const isTokenExpired = dayjs().isAfter(dayjs(payload.exp * 1000));
    if (isTokenExpired) {
      return SerializeHttpResponse(null, HttpStatus.UNAUTHORIZED, AUTH_ERRORS.REFRESH_EXPIRE);
    }
    return await this.authService.verifyUserRefreshToken(req.cookies?.refresh, payload.sub);
  }
}
