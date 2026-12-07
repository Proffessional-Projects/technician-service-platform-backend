import { Body, Controller, Get, Post, Req, Res, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiBody, ApiOkResponse, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Response } from 'express';
import { AuthService } from 'src/auth/auth.service';
import { AppleAuthDto } from 'src/auth/dto/apple.dto';
import { OTPUserDto, UserEmailDto, VerifyResetPasswordDto } from 'src/auth/dto/forgot-password.dto';
import { OtpDto } from 'src/auth/dto/otp.dto';
import { adminSignup, SignupDto } from 'src/auth/dto/signup.dto';
import { AccessType } from 'src/common/decorators/access-type.decorator';
import { ICustomRequest } from 'src/common/interfaces/custom-request';
import { TokenAccess } from 'src/constants/config';
import { GoogleOAuthGuard } from 'src/Google/google-oauth.guard';
import { AccessTypeGuard } from 'src/JWT/guards/access-type.guard';
import { JwtAuthGuard } from 'src/JWT/guards/jwt-auth.guard';
import { JwtRefreshGuard } from 'src/JWT/guards/jwt-refresh.guard';
import { LocalAuthGuard } from 'src/JWT/guards/local-auth.guard';

import { SkipSuspensionCheck } from '../common/decorators/skip-suspension-check.decorator';
import { FacebookDto } from './dto/facebook.dto';
import { GoogleDto } from './dto/google.dto';
import { SignInDto } from './dto/signin.dto';
import { SocialRoleDto } from './dto/social-role.dto';
@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  @Post('signup')
  async signup(@Body() signUpDto: SignupDto, @Res() res: Response) {
    const response = await this.authService.signup(signUpDto);
    return res.status(response.status).json(response);
  }

  @Post('verify-email')
  async verifySignupOtp(@Body() userInput: OtpDto, @Req() req: Request, @Res() res: Response) {
    const result = await this.authService.verifyEmail(userInput, req);
    return res.status(result.status).json(result);
  }

  @UseGuards(JwtRefreshGuard)
  @Get('refresh')
  @ApiOkResponse()
  async refreshLocalToken(@Req() req: ICustomRequest, @Res() res: Response) {
    const response = await this.authService.login(req.user, req);
    return res.status(response.status).json(response);
  }

  @Post('admin-signup')
  adminSignup(@Body() data: adminSignup) {
    return this.authService.signup({ ...data, role: Role.ADMIN, phoneNumber: '' }, true);
  }

  @ApiBody({ type: SignInDto })
  @UseGuards(LocalAuthGuard)
  @Post('login')
  @SkipSuspensionCheck()
  @ApiOperation({ summary: 'Login user' })
  async login(@Req() req: ICustomRequest, @Res() res: Response) {
    const response = await this.authService.login(req.user, req);
    return res.status(response.status).json(response);
  }

  @Post('forgot-password')
  @SkipSuspensionCheck()
  @ApiOperation({ summary: 'Forgot password' })
  async forgotPassword(@Body() data: UserEmailDto, @Res() res: Response) {
    const response = await this.authService.forgotPassword(data);
    return res.status(response.status).json(response);
  }

  @Post('verify-reset-password-otp')
  async verifyResetPasswordOtp(@Body() data: OTPUserDto, @Res() res: Response) {
    const response = await this.authService.verifyResetOtp(data);
    return res.status(response.status).json(response);
  }

  @Post('reset-password')
  @SkipSuspensionCheck()
  @ApiOperation({ summary: 'Reset password' })
  @UseGuards(JwtAuthGuard, AccessTypeGuard)
  @AccessType(TokenAccess.TWO_FACTOR_AUTH)
  @ApiBearerAuth()
  async resetPassword(
    @Req() req: ICustomRequest,
    @Body() data: VerifyResetPasswordDto,
    @Res() res: Response,
  ) {
    const response = await this.authService.resetPassword(data, req.user.id);
    return res.status(response.status).json(response);
  }
  @Get('google')
  @UseGuards(GoogleOAuthGuard)
  @ApiQuery({ name: 'role', enum: Role, required: true })
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  async googleAuth(@Req() _req) {}

  @Get('google-redirect')
  @UseGuards(GoogleOAuthGuard)
  async googleAuthRedirect(@Req() req, @Res() res: Response) {
    const url = await this.authService.socialLogin(req);
    return res.redirect(url);
  }

  @Post('google/verify')
  async handleGoogleAuth(
    @Body() googleDto: GoogleDto,
    @Req() req: ICustomRequest,
    @Res() res: Response,
  ) {
    const response = await this.authService.verifyGoogleToken(googleDto, req);
    return res.status(response.status).json(response);
  }

  @Post('resend-signup-otp')
  async resendSignUpOtp(@Body() data: UserEmailDto, @Res() res: Response) {
    const response = await this.authService.resendSignupOtp(data);
    return res.status(response.status).json(response);
  }

  @Get('/facebook')
  @UseGuards(AuthGuard('facebook'))
  async facebookAuth() {}

  @Get('/facebook-redirect')
  @UseGuards(AuthGuard('facebook'))
  async facebookLoginRedirect(@Req() req, @Res() res: Response) {
    const url = await this.authService.socialLogin(req);
    return res.redirect(url);
  }

  @Post('facebook/verify')
  async handleProfileAuth(
    @Body() facebookDto: FacebookDto,
    @Req() req: ICustomRequest,
    @Res() res: Response,
  ) {
    const response = await this.authService.verifyFacebookToken(facebookDto, req);
    return res.status(response.status).json(response);
  }

  @Post('apple/callback')
  @ApiBody({ type: AppleAuthDto })
  @ApiOperation({ summary: 'Apple Sign-In callback' })
  async appleCallback(
    @Body() appleData: AppleAuthDto,
    @Req() req: ICustomRequest,
    @Res() res: Response,
  ) {
    const response = await this.authService.verifyAppleToken(appleData, req);
    return res.status(response.status).json(response);
  }

  @Post('role')
  @ApiOperation({ summary: 'Get user role by social token' })
  async getRoleBySocialToken(@Body() socialRoleDto: SocialRoleDto, @Res() res: Response) {
    const response = await this.authService.getRoleBySocialToken(
      socialRoleDto.token,
      socialRoleDto.provider,
    );
    return res.status(response.status).json(response);
  }
}
