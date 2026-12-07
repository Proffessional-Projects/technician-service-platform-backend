import { HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import dayjs from 'dayjs';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ACCESS_KEY, Config } from 'src/constants/config';
import { AUTH_ERRORS } from 'src/constants/errors/auth';
import { JwtFactory } from 'src/JWT/jwt.factory';
import { UsersService } from 'src/users/users.service';
import { SerializeHttpResponse } from 'src/utils/serializer';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    configService: ConfigService,
    private readonly userService: UsersService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([
        ExtractJwt.fromAuthHeaderAsBearerToken(),
        (req) => req.cookies?.token,
      ]),
      ignoreExpiration: true,
      secretOrKey: configService.get<string>(Config.JWT_SECRET),
      usernameField: 'email',
      passwordField: 'password',
    });
  }

  async validate(payload: JwtFactory) {
    const isTokenExpired = dayjs().isAfter(dayjs(payload.exp * 1000));
    if (isTokenExpired) {
      return SerializeHttpResponse(null, HttpStatus.UNAUTHORIZED, AUTH_ERRORS.TOKEN_EXPIRE);
    }

    const user = await this.userService.getUserByEmail(payload.sub);
    if (!user) {
      return SerializeHttpResponse(null, HttpStatus.UNAUTHORIZED, AUTH_ERRORS.UNAUTHORIZED);
    }

    // Check if user account is deleted
    if (user.isDeleted) {
      return SerializeHttpResponse(
        null,
        HttpStatus.UNAUTHORIZED,
        AUTH_ERRORS.ACCOUNT_ALREADY_DELETED,
      );
    }

    return { ...user, [ACCESS_KEY]: payload.access };
  }
}
