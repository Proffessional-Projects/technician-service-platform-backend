import { ApiProperty } from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { IsEmail, IsNotEmpty, IsString } from 'class-validator';

export class OtpDto implements Pick<Prisma.OTPCreateInput, 'user' | 'otp'> {
  user: Prisma.UserCreateNestedOneWithoutOTPInput;
  @ApiProperty()
  @IsEmail()
  @IsNotEmpty()
  email: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  otp: string;
}
