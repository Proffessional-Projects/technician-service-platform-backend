import { ApiProperty } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { AUTH_ERRORS } from 'src/constants/errors/auth';
import { AllowedRoles } from './signup.dto';

export class GoogleDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  accessToken: string;

  @ApiProperty({ enum: AllowedRoles })
  @IsOptional()
  @IsEnum(AllowedRoles, {
    message: AUTH_ERRORS.SIGNUP_ROLE_CONFLICT,
  })
  role?: Role;
}
