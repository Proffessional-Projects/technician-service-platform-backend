import { ApiProperty } from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { IsEmail, IsNotEmpty, IsString, Matches } from 'class-validator';
import { AUTH_ERRORS, passwordRegex } from 'src/constants/errors/auth';

export class UserEmailDto implements Pick<Prisma.UserCreateInput, 'email'> {
  @ApiProperty()
  @IsEmail()
  @IsNotEmpty()
  readonly email: string;
}

export class OTPUserDto implements Pick<Prisma.UserCreateInput, 'email' | 'OTP'> {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  email: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  otp: string;
}

export class VerifyResetPasswordDto implements Pick<Prisma.UserCreateInput, 'password'> {
  @ApiProperty()
  @IsString()
  @Matches(passwordRegex, {
    message: AUTH_ERRORS.STRONG_PASSWORD,
  })
  password: string;
}
