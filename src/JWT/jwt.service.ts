import { HttpException, HttpStatus, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Config, DEFAULT_TOKEN_VALIDITY, TokenAccess } from 'src/constants/config';
import { AUTH_ERRORS } from 'src/constants/errors/auth';

import { JwtFactory } from './jwt.factory';

@Injectable()
export class JwtServiceLocal {
  private readonly logger = new Logger(JwtServiceLocal.name);
  constructor(
    private readonly configService: ConfigService,
    private readonly jwtService: JwtService,
  ) {}

  async generateAuthToken(
    userId: string,
    access?: TokenAccess,
    tokenValidity?: number,
  ): Promise<{ accessToken: string; refreshToken: string }> {
    const accessTokenPayload = new JwtFactory(
      this.configService.get<string>(Config.ISSUER),
      this.configService.get<string>(Config.AUDIENCE),
      userId,
      this.configService.get<string>(Config.TOKEN_KEY), // Replace with your actual token key
      tokenValidity ?? DEFAULT_TOKEN_VALIDITY,
      access,
    );

    const refreshTokenPayload = new JwtFactory(
      this.configService.get<string>(Config.ISSUER),
      this.configService.get<string>(Config.AUDIENCE),
      userId,
      this.configService.get<string>(Config.TOKEN_KEY),
      parseInt(this.configService.get(Config.JWT_REFRESH_EXPIRY)),
      TokenAccess.REFRESH,
    );

    const accessToken = this.jwtService.sign({ ...accessTokenPayload });

    const refreshToken = this.jwtService.sign(
      { ...refreshTokenPayload },
      {
        secret: this.configService.get(Config.JWT_REFRESH_SECRET),
      },
    );
    return { accessToken, refreshToken };
  }

  async verifyToken(token: string): Promise<JwtFactory> {
    try {
      return await this.jwtService.verify(token);
    } catch (error) {
      this.logger.error(error);
      throw new HttpException(
        {
          status: HttpStatus.UNAUTHORIZED,
          error: AUTH_ERRORS.TOKEN_EXPIRE,
        },
        HttpStatus.UNAUTHORIZED,
      );
    }
  }
}
