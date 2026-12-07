import { ApiProperty } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { IsEnum, IsOptional, IsString } from 'class-validator';

import { AllowedRoles } from './signup.dto';

export class AppleFullNameDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  givenName?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  familyName?: string;
}

export class AppleAuthDto {
  @ApiProperty()
  @IsString()
  accessToken: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  email?: string;

  @ApiProperty({ required: false, type: AppleFullNameDto })
  @IsOptional()
  fullName?: AppleFullNameDto;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  authorizationCode?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  realUserStatus?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  user?: string;

  @ApiProperty({ enum: AllowedRoles })
  @IsOptional()
  @IsEnum(AllowedRoles)
  role?: Role;
}
