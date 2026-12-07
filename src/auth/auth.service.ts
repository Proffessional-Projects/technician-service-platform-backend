/* eslint-disable @typescript-eslint/no-explicit-any */
import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AccessType, Prisma, Provider, Role } from '@prisma/client';
import axios from 'axios';
import * as bcrypt from 'bcrypt';
import { instanceToPlain } from 'class-transformer';
import { Request } from 'express';
import { OAuth2Client } from 'google-auth-library';
import * as jwt from 'jsonwebtoken';
import jwksRsa from 'jwks-rsa';
import { AppleAuthDto } from 'src/auth/dto/apple.dto';
import { OTPUserDto, UserEmailDto, VerifyResetPasswordDto } from 'src/auth/dto/forgot-password.dto';
import { AwsSesService } from 'src/AWS/aws-ses.service';
import { Config, TokenAccess } from 'src/constants/config';
import { AUTH_ERRORS } from 'src/constants/errors/auth';
import { AUTH_SUCCESS } from 'src/constants/success/auth';
import { JwtServiceLocal } from 'src/JWT/jwt.service';
import { EMAIL_SUBJECT } from 'src/types/email';
import { LoginData, UserDetail } from 'src/users/entity/user.entity';
import { UsersService } from 'src/users/users.service';
import { createHashPassword } from 'src/utils';
import { extractDeviceInfo } from 'src/utils/deviceInfo';
import { generateOtpEmailBody, generateOtpEmailVerificationBody } from 'src/utils/email-template';
import { SerializeHttpResponse } from 'src/utils/serializer';

import { FacebookDto } from './dto/facebook.dto';
import { GoogleDto } from './dto/google.dto';
import { OtpDto } from './dto/otp.dto';
import { AllowedRoles, SignupDto } from './dto/signup.dto';
import { OtpService } from './otp.service';

@Injectable()
export class AuthService {
  constructor(
    private googleClient: OAuth2Client,
    private readonly userService: UsersService,
    private readonly otpService: OtpService,
    private readonly awsSesService: AwsSesService,
    private readonly jwtService: JwtServiceLocal,
    private readonly configService: ConfigService,
  ) {
    this.googleClient = new OAuth2Client(
      this.configService.get<string>(Config.GOOGLE_CLIENT_ID),
      this.configService.get<string>(Config.GOOGLE_CLIENT_SECRET),
    );
  }

  async verifyPassword(plainTextPassword: string, hashedPassword: string) {
    return bcrypt.compare(plainTextPassword, hashedPassword);
  }

  async signup(data: SignupDto, isAdminAuth: boolean = false) {
    const { fullName, profileImage, ...userData } = data;
    const response = await this.userService.create({
      ...userData,
      authProvider: Provider.LOCAL,
      verified: isAdminAuth,
      profile: {
        create: {
          fullName,
          profileImage,
        },
      },
    });

    if (isAdminAuth) {
      return SerializeHttpResponse(response.data, HttpStatus.CREATED, AUTH_SUCCESS.ADMIN_CREATED);
    }

    const otpRes = await this.otpService.generateOTP(
      response.data.email,
      response.data.id,
      AccessType.VERIFY_EMAIL,
    );
    try {
      const emailBody = generateOtpEmailVerificationBody(otpRes.otp);

      await this.awsSesService.sendEmail(
        response.data.email,
        EMAIL_SUBJECT.SIGNUP_OTP,
        emailBody,
        true,
      );

      return SerializeHttpResponse({ data: {} }, HttpStatus.CREATED, AUTH_SUCCESS.ACCOUNT_CREATION);
    } catch (err) {
      Logger.error(err, 'Auth Service - Signup');
      return SerializeHttpResponse(
        null,
        HttpStatus.INTERNAL_SERVER_ERROR,
        AUTH_ERRORS.ACCOUNT_CREATION,
      );
    }
  }

  // Validate user credentials
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  async validateUser(email: string, password: string): Promise<any> {
    const user = await this.userService.findOneByCondition(
      { email: email.toLowerCase() },
      true,
      true,
      false,
    );
    if (!user) {
      return SerializeHttpResponse(null, HttpStatus.NOT_FOUND, AUTH_ERRORS.INVALID_USER);
    }

    // Check if user account is deleted
    if (user.isDeleted) {
      return SerializeHttpResponse(null, HttpStatus.FORBIDDEN, AUTH_ERRORS.ACCOUNT_ALREADY_DELETED);
    }

    if (!user.verified) {
      return SerializeHttpResponse(null, HttpStatus.FORBIDDEN, AUTH_ERRORS.NOT_VERIFIED);
    }

    const isPasswordValid = await this.verifyPassword(password, user.password);

    if (isPasswordValid) {
      if (user.role == Role.TECHNICIAN && !user.technician?.verifiedByAdmin) {
        return SerializeHttpResponse(
          null,
          HttpStatus.FORBIDDEN,
          AUTH_ERRORS.VERIFICATION_IN_PROCESS,
        );
      }
      delete user.password; //although using Entity to sanitize response, deleting for added surety
      return user;
    }

    return SerializeHttpResponse(null, HttpStatus.BAD_REQUEST, AUTH_ERRORS.INVALID_USER);
  }

  async verifyEmail(payload: OtpDto, req) {
    const user = await this.userService.getUserByEmail(payload.email);

    if (!user) {
      return SerializeHttpResponse(null, HttpStatus.NOT_FOUND, AUTH_ERRORS.USER_NOT_FOUND);
    }

    await this.otpService.validateOTP(
      {
        otp: payload.otp,
        userId: user.id,
        email: user.email,
      },
      AccessType.VERIFY_EMAIL,
    );

    const userData = await this.userService.update(
      { id: user.id },
      { verified: true },
      { profile: true, settings: true },
    );

    return await this.login({ ...userData, password: undefined }, req);
  }
  // Login function to return the token
  async login(user: UserDetail, req: Request) {
    const token = await this.jwtService.generateAuthToken(
      user.email,
      TokenAccess.LOGIN,
      parseInt(this.configService.get(Config.JWT_ACCESS_EXPIRY)),
    );

    Logger.log('NODE ENV = ' + this.configService.get<string>(Config.NODE_ENV));

    const tokenExpiryTime = new Date();
    tokenExpiryTime.setTime(
      tokenExpiryTime.getTime() + parseInt(this.configService.get(Config.JWT_REFRESH_EXPIRY)),
    );

    const sessionPayload: Prisma.SessionCreateWithoutUserInput = {
      refreshToken: await bcrypt.hash(token.refreshToken, 10),
      expiresAt: tokenExpiryTime,
      ...extractDeviceInfo(req),
      revoked: false,
    };
    await this.userService.update(
      { id: user.id },
      {
        session: {
          upsert: {
            where: { userId: user.id },
            update: sessionPayload,
            create: sessionPayload,
          },
        },
      },
      {},
    );

    return SerializeHttpResponse(
      instanceToPlain(new LoginData({ user, token })),
      HttpStatus.OK,
      AUTH_SUCCESS.ACCOUNT_LOGIN,
    );
  }

  async forgotPassword(data: UserEmailDto) {
    const user = await this.userService.getUserByEmail(data.email);
    if (!user) {
      return SerializeHttpResponse({ data: {} }, HttpStatus.NOT_FOUND, AUTH_ERRORS.USER_NOT_FOUND);
    }
    if (user.role === Role.ADMIN) {
      return SerializeHttpResponse({ data: {} }, HttpStatus.FORBIDDEN, AUTH_ERRORS.UNAUTHORIZED);
    }

    try {
      const otpRes = await this.otpService.generateOTP(
        user.email,
        user.id,
        AccessType.FORGOT_PASSWORD,
      );
      const emailBody = generateOtpEmailBody(otpRes.otp);

      await this.awsSesService.sendEmail(
        user.email.toLowerCase(),
        EMAIL_SUBJECT.FORGOT_PASSWORD_OTP,
        emailBody,
        true,
      );

      return SerializeHttpResponse({ data: {} }, HttpStatus.OK, AUTH_SUCCESS.FORGOT_PASSWORD);
    } catch (err) {
      Logger.error(err, 'Forgot Password');
      return SerializeHttpResponse(
        null,
        HttpStatus.INTERNAL_SERVER_ERROR,
        AUTH_ERRORS.FORGOT_PASSWORD,
      );
    }
  }

  async resendSignupOtp(data: UserEmailDto) {
    const user = await this.userService.getUserByEmail(data.email);

    if (!user) {
      return SerializeHttpResponse(null, HttpStatus.NOT_FOUND, AUTH_ERRORS.USER_NOT_FOUND);
    }
    if (user.role === Role.ADMIN) {
      return SerializeHttpResponse(null, HttpStatus.FORBIDDEN, AUTH_ERRORS.UNAUTHORIZED);
    }
    if (user.verified) {
      return SerializeHttpResponse(null, HttpStatus.BAD_REQUEST, AUTH_ERRORS.ALREADY_VERIFIED);
    }

    try {
      const otpRes = await this.otpService.generateOTP(
        user.email,
        user.id,
        AccessType.VERIFY_EMAIL,
      );
      const emailBody = generateOtpEmailVerificationBody(otpRes.otp);

      await this.awsSesService.sendEmail(user.email, EMAIL_SUBJECT.SIGNUP_OTP, emailBody, true);

      return SerializeHttpResponse({ data: {} }, HttpStatus.CREATED, AUTH_SUCCESS.OTP_RESEND);
    } catch (err) {
      Logger.error(err, 'Resend SignUp OTP');
      return SerializeHttpResponse(null, HttpStatus.INTERNAL_SERVER_ERROR, AUTH_ERRORS.OTP_RESEND);
    }
  }

  async verifyResetOtp(data: OTPUserDto) {
    const user = await this.userService.getUserByEmail(data.email);

    if (!user) {
      return SerializeHttpResponse({ data: {} }, HttpStatus.NOT_FOUND, AUTH_ERRORS.USER_NOT_FOUND);
    }
    await this.otpService.validateOTP(
      {
        otp: data.otp,
        userId: user.id,
        email: user.email,
      },
      AccessType.FORGOT_PASSWORD,
    );

    const token = await this.jwtService.generateAuthToken(
      user.email,
      TokenAccess.TWO_FACTOR_AUTH,
      parseInt(this.configService.get(Config.JWT_TWO_FACTOR_EXPIRY)),
    );

    return SerializeHttpResponse(
      { data: { two_factor_token: token.accessToken } },
      HttpStatus.OK,
      AUTH_SUCCESS.OTP_VERIFIED,
    );
  }

  async resetPassword(data: VerifyResetPasswordDto, user_id: UserDetail['id']) {
    const { data: user } = await this.userService.findOne(user_id);

    if (!user) {
      return SerializeHttpResponse({ data: {} }, HttpStatus.NOT_FOUND, AUTH_ERRORS.USER_NOT_FOUND);
    }
    try {
      const hashedPassword = await createHashPassword(data.password);
      await this.userService.update({ email: user.email }, { password: hashedPassword }, {});
      return SerializeHttpResponse({ data: {} }, HttpStatus.OK, AUTH_SUCCESS.RESET_PASSWORD);
    } catch (err) {
      Logger.error(err, 'resetPassword');
      return SerializeHttpResponse(
        null,
        HttpStatus.INTERNAL_SERVER_ERROR,
        AUTH_ERRORS.FORGOT_PASSWORD,
      );
    }
  }

  async socialLogin(req) {
    if (!req.user) {
      return `${this.configService.get<string>(Config.FRONTEND_AUTH_FAILURE_URL)}?success=false&error=${AUTH_ERRORS.AN_ERROR_OCCURRED}`;
    }
    if (!AllowedRoles.includes(req.user.role)) {
      return `${this.configService.get<string>(Config.FRONTEND_AUTH_FAILURE_URL)}?success=false&error=${AUTH_ERRORS.UNAUTHORIZED}`;
    }

    const user = await this.userService.getUserByEmail(req.user.email);
    if (!user) {
      if (!req.user.role) {
        return `${this.configService.get<string>(Config.FRONTEND_AUTH_FAILURE_URL)}?success=false&error=${AUTH_ERRORS.SIGNUP_REQUIRED}`;
      }
      await this.userService.create({
        email: req.user.email,
        password: '',
        authProvider: req.user.authProvider,
        phoneNumber: '',
        verified: true,
        role: req.user.role,
        profile: {
          create: {
            fullName: req.user.fullName,
            profileImage: req.user.picture ?? '',
          },
        },
      });
    } else {
      // Check if user account is deleted
      if (user.isDeleted) {
        return `${this.configService.get<string>(Config.FRONTEND_AUTH_FAILURE_URL)}?success=false&error=${AUTH_ERRORS.ACCOUNT_ALREADY_DELETED}`;
      }
    }
    return `${this.configService.get<string>(Config.FRONTEND_AUTH_SUCCESS_URL)}?success=true&token=${req.user.accessToken}&provider=${req.user.authProvider}`;
  }

  async verifyGoogleToken(data: GoogleDto, req: Request) {
    try {
      const response = await axios.get('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: {
          Authorization: `Bearer ${data.accessToken}`,
        },
      });

      if (!response.data?.email) {
        return SerializeHttpResponse(null, HttpStatus.NOT_FOUND, AUTH_ERRORS.USER_NOT_FOUND);
      }

      const user = await this.userService.findOneByCondition(
        { email: response.data.email.toLowerCase() },
        true,
        true,
        false,
      );

      // Check if user account is deleted
      if (user && user.isDeleted) {
        return SerializeHttpResponse(
          null,
          HttpStatus.FORBIDDEN,
          AUTH_ERRORS.ACCOUNT_ALREADY_DELETED,
        );
      }

      // if (
      //   user &&
      //   // !data.role &&
      //   user.role === Role.TECHNICIAN &&
      //   !user.technician?.verifiedByAdmin
      // ) {
      //   return SerializeHttpResponse(
      //     null,
      //     HttpStatus.FORBIDDEN,
      //     AUTH_ERRORS.VERIFICATION_IN_PROCESS,
      //   );
      // }

      // If user exists and no role provided -> login
      if (
        user &&
        user.role
        // && !data.role
      ) {
        if (user.role === Role.TECHNICIAN) {
          if (user.technician?.skillSet?.length && !user.technician?.verifiedByAdmin) {
            return SerializeHttpResponse(
              null,
              HttpStatus.FORBIDDEN,
              AUTH_ERRORS.VERIFICATION_IN_PROCESS,
            );
          }
        }
        const userDetail = {
          ...user,
          password: undefined,
          session: null,
        } as unknown as UserDetail;
        return await this.login(userDetail, req);
      }

      // If user exists and role provided -> error
      // if (user && data.role) {
      //   return SerializeHttpResponse(null, HttpStatus.CONFLICT, AUTH_ERRORS.DUPLICATE_EMAIL);
      // }

      // If user doesn't exist and no role -> error
      if (!data.role) {
        return SerializeHttpResponse(null, HttpStatus.BAD_REQUEST, AUTH_ERRORS.SIGNUP_REQUIRED);
      }

      // If user doesn't exist and role provided -> create account & login
      const newUser = await this.userService.create({
        email: response.data.email.toLowerCase(),
        password: '',
        authProvider: Provider.GOOGLE,
        phoneNumber: '',
        verified: true,
        role: data.role,
        profile: {
          create: {
            fullName: response.data.name || '',
            profileImage: response.data.picture || '',
          },
        },
      });

      const userDetail = {
        ...newUser.data,
        password: undefined,
        session: null,
      } as unknown as UserDetail;
      return await this.login(userDetail, req);
    } catch (error) {
      Logger.error(error, 'Google Token Verification - Axios Error');
      // Only handle axios errors (Google API request errors)
      if (axios.isAxiosError(error)) {
        const errorMessage =
          error.response?.data?.error_description ||
          error.response?.data?.error ||
          error.message ||
          AUTH_ERRORS.INVALID_TOKEN;

        const statusCode = error.response?.status || HttpStatus.UNAUTHORIZED;

        return SerializeHttpResponse(null, statusCode, errorMessage);
      }

      // For non-axios errors, re-throw them to be handled by the global error handler
      throw error;
    }
  }

  async verifyFacebookToken(data: FacebookDto, req: Request) {
    try {
      const userDetailsResponse = await axios.get(
        `https://graph.facebook.com/me?fields=id,name,email,picture&access_token=${data.accessToken}`,
      );
      if (!userDetailsResponse?.data?.email) {
        return SerializeHttpResponse(null, HttpStatus.NOT_FOUND, AUTH_ERRORS.USER_NOT_FOUND);
      }

      const user = await this.userService.findOneByCondition(
        { email: userDetailsResponse.data.email.toLowerCase() },
        true,
        true,
        false,
      );

      // Check if user account is deleted
      if (user && user.isDeleted) {
        return SerializeHttpResponse(
          null,
          HttpStatus.FORBIDDEN,
          AUTH_ERRORS.ACCOUNT_ALREADY_DELETED,
        );
      }

      // if (
      //   user &&
      //   // !data.role &&
      //   user.role === Role.TECHNICIAN &&
      //   !user.technician?.verifiedByAdmin
      // ) {
      //   return SerializeHttpResponse(
      //     null,
      //     HttpStatus.FORBIDDEN,
      //     AUTH_ERRORS.VERIFICATION_IN_PROCESS,
      //   );
      // }

      // If user exists and no role provided -> login
      if (
        user &&
        user.role
        // && !data.role
      ) {
        if (user.role === Role.TECHNICIAN) {
          if (user.technician?.skillSet?.length && !user.technician?.verifiedByAdmin) {
            return SerializeHttpResponse(
              null,
              HttpStatus.FORBIDDEN,
              AUTH_ERRORS.VERIFICATION_IN_PROCESS,
            );
          }
        }
        const userDetail = {
          ...user,
          password: undefined,
          session: null,
        } as unknown as UserDetail;
        return await this.login(userDetail, req);
      }

      // If user exists and role provided -> error
      // if (user && data.role) {
      //   return SerializeHttpResponse(null, HttpStatus.CONFLICT, AUTH_ERRORS.DUPLICATE_EMAIL);
      // }

      // If user doesn't exist and no role -> error
      if (!data.role) {
        return SerializeHttpResponse(null, HttpStatus.BAD_REQUEST, AUTH_ERRORS.SIGNUP_REQUIRED);
      }

      // If user doesn't exist and role provided -> create account & login
      const newUser = await this.userService.create({
        email: userDetailsResponse.data.email.toLowerCase(),
        password: '',
        authProvider: Provider.FACEBOOK,
        phoneNumber: '',
        verified: true,
        role: data.role,
        profile: {
          create: {
            fullName: userDetailsResponse.data.name || '',
            profileImage: userDetailsResponse.data.picture?.data?.url || '',
          },
        },
      });

      const userDetail = {
        ...newUser.data,
        password: undefined,
        session: null,
      } as unknown as UserDetail;
      return await this.login(userDetail, req);
    } catch (error) {
      Logger.error(error, 'Facebook Token Verification - Axios Error');
      // Only handle axios errors (Facebook API request errors)
      if (axios.isAxiosError(error)) {
        const errorMessage =
          error.response?.data?.error_description ||
          error.response?.data?.error?.message ||
          error.response?.data?.error ||
          error.message ||
          AUTH_ERRORS.INVALID_TOKEN;

        const statusCode = error.response?.status || HttpStatus.UNAUTHORIZED;

        return SerializeHttpResponse(null, statusCode, errorMessage);
      }

      // For non-axios errors, re-throw them to be handled by the global error handler
      throw error;
    }
  }

  async verifyAppleToken(appleData: AppleAuthDto, req: Request) {
    try {
      // Logger.log('Apple Auth: Starting verification');

      const decodedHeader = jwt.decode(appleData.accessToken, { complete: true });
      if (!decodedHeader || typeof decodedHeader === 'string') {
        return SerializeHttpResponse(null, HttpStatus.BAD_REQUEST, AUTH_ERRORS.INVALID_TOKEN);
      }
      const kid = decodedHeader.header.kid;
      // const alg = decodedHeader.header.alg;

      const client = jwksRsa({
        jwksUri: 'https://appleid.apple.com/auth/keys',
        cache: true,
        cacheMaxEntries: 5,
        cacheMaxAge: 600000, // 10 min
      });

      const key = await new Promise<any>((resolve, reject) => {
        client.getSigningKey(kid, (err, key) => {
          if (err) return reject(err);
          resolve(key);
        });
      });
      const publicKey = key.getPublicKey();

      let payload: any;
      try {
        payload = jwt.verify(appleData.accessToken, publicKey, { algorithms: ['RS256'] });
      } catch (error) {
        Logger.error('Apple Auth: JWT verification failed', error);
        return SerializeHttpResponse(null, HttpStatus.BAD_REQUEST, AUTH_ERRORS.INVALID_TOKEN);
      }

      // Claims validation
      if (
        payload.iss !== 'https://appleid.apple.com' ||
        payload.aud !== this.configService.get<string>(Config.APPLE_CLIENT_ID)
      ) {
        Logger.error('Apple Auth: Invalid issuer or audience', payload);
        return SerializeHttpResponse(null, HttpStatus.BAD_REQUEST, AUTH_ERRORS.INVALID_TOKEN);
      }

      if (!payload.email || !payload.email_verified) {
        Logger.error('Apple Auth: Missing or unverified email', payload);
        return SerializeHttpResponse(
          null,
          HttpStatus.BAD_REQUEST,
          'Email is required and must be verified for Apple Sign-In',
        );
      }

      // Check if user exists
      const existingUser = await this.userService.findOneByCondition(
        { email: payload.email.toLowerCase() },
        true,
        true,
        false,
      );

      // Check if user account is deleted
      if (existingUser && existingUser.isDeleted) {
        return SerializeHttpResponse(
          null,
          HttpStatus.FORBIDDEN,
          AUTH_ERRORS.ACCOUNT_ALREADY_DELETED,
        );
      }

      // If user exists and no role provided -> login
      if (
        existingUser &&
        existingUser.role
        // && !appleData.role
      ) {
        if (existingUser.role === Role.TECHNICIAN) {
          if (
            existingUser.technician?.skillSet?.length &&
            !existingUser.technician?.verifiedByAdmin
          ) {
            return SerializeHttpResponse(
              null,
              HttpStatus.FORBIDDEN,
              AUTH_ERRORS.VERIFICATION_IN_PROCESS,
            );
          }
        }

        const userDetail = {
          ...existingUser,
          password: undefined,
          session: null,
        } as unknown as UserDetail;
        return await this.login(userDetail, req);
      }

      // If user exists and role provided -> error
      // if (existingUser && appleData.role) {
      // return SerializeHttpResponse(null, HttpStatus.CONFLICT, AUTH_ERRORS.DUPLICATE_EMAIL);
      // }

      // If user doesn't exist and no role -> error
      if (!appleData.role) {
        return SerializeHttpResponse(null, HttpStatus.BAD_REQUEST, AUTH_ERRORS.SIGNUP_REQUIRED);
      }

      // If user doesn't exist and role provided -> create account & login
      const fullName = appleData.fullName
        ? `${appleData.fullName.givenName || ''} ${appleData.fullName.familyName || ''}`.trim()
        : payload.name || 'Apple User';

      const newUser = await this.userService.create({
        email: payload.email.toLowerCase(),
        password: '', // Apple users don't have passwords
        authProvider: Provider.APPLE,
        phoneNumber: '',
        verified: true,
        role: appleData.role,
        profile: {
          create: {
            fullName,
            profileImage: '', // Apple doesn't provide profile images
          },
        },
      });

      const userDetail = {
        ...newUser.data,
        password: undefined,
        session: null,
      } as unknown as UserDetail;

      return await this.login(userDetail, req);
    } catch (error) {
      Logger.error('Apple Auth Error:', error);
      throw error;
    }
  }

  async verifyUserRefreshToken(refreshToken: string, email: string) {
    try {
      const user = await this.userService.findUserWithActiveSession({
        email: email,
      });

      if (!user) return false;
      const isAuthenticated = bcrypt.compareSync(refreshToken, user.session.refreshToken);
      return isAuthenticated && user;
    } catch (error) {
      Logger.error(error, 'AuthService::verifyUserRefreshToken');
      return SerializeHttpResponse(null, HttpStatus.UNAUTHORIZED, AUTH_ERRORS.INVALID_TOKEN);
    }
  }

  async getRoleBySocialToken(token: string, provider: 'google' | 'facebook' | 'apple') {
    try {
      let email: string;

      switch (provider) {
        case 'google':
          const googleResponse = await axios.get('https://www.googleapis.com/oauth2/v3/userinfo', {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          });
          email = googleResponse.data?.email;
          break;

        case 'facebook':
          const facebookResponse = await axios.get(
            `https://graph.facebook.com/me?fields=id,name,email,picture&access_token=${token}`,
          );
          email = facebookResponse.data?.email;
          break;

        case 'apple':
          // Decode and verify Apple token
          const decodedHeader = jwt.decode(token, { complete: true });
          if (!decodedHeader || typeof decodedHeader === 'string') {
            return SerializeHttpResponse(null, HttpStatus.BAD_REQUEST, AUTH_ERRORS.INVALID_TOKEN);
          }

          const kid = decodedHeader.header.kid;
          const client = jwksRsa({
            jwksUri: 'https://appleid.apple.com/auth/keys',
            cache: true,
            cacheMaxEntries: 5,
            cacheMaxAge: 600000, // 10 min
          });

          const key = await new Promise<any>((resolve, reject) => {
            client.getSigningKey(kid, (err, key) => {
              if (err) return reject(err);
              resolve(key);
            });
          });
          const publicKey = key.getPublicKey();

          const payload: any = jwt.verify(token, publicKey, { algorithms: ['RS256'] });

          // Validate Apple token claims
          if (
            payload.iss !== 'https://appleid.apple.com' ||
            payload.aud !== this.configService.get<string>(Config.APPLE_CLIENT_ID)
          ) {
            return SerializeHttpResponse(null, HttpStatus.BAD_REQUEST, AUTH_ERRORS.INVALID_TOKEN);
          }

          email = payload.email;
          break;

        default:
          return SerializeHttpResponse(null, HttpStatus.BAD_REQUEST, 'Invalid provider');
      }

      if (!email) {
        return SerializeHttpResponse(null, HttpStatus.NOT_FOUND, AUTH_ERRORS.USER_NOT_FOUND);
      }

      // Find user by email
      const user = await this.userService.findOneByCondition(
        { email: email.toLowerCase() },
        true,
        true,
        false,
      );

      if (!user) {
        return SerializeHttpResponse(null, HttpStatus.NOT_FOUND, AUTH_ERRORS.USER_NOT_FOUND);
      }

      if (user.isDeleted) {
        return SerializeHttpResponse(
          null,
          HttpStatus.FORBIDDEN,
          AUTH_ERRORS.ACCOUNT_ALREADY_DELETED,
        );
      }

      return SerializeHttpResponse(
        { role: user.role, email: user.email },
        HttpStatus.OK,
        'User role retrieved successfully',
      );
    } catch (error) {
      Logger.error(`Error getting role by ${provider} token:`, error);

      if (axios.isAxiosError(error)) {
        const errorMessage =
          error.response?.data?.error_description ||
          error.response?.data?.error?.message ||
          error.response?.data?.error ||
          error.message ||
          AUTH_ERRORS.INVALID_TOKEN;

        const statusCode = error.response?.status || HttpStatus.UNAUTHORIZED;
        return SerializeHttpResponse(null, statusCode, errorMessage);
      }

      throw error;
    }
  }
}
