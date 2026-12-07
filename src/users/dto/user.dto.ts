import { OmitType } from '@nestjs/mapped-types';
import { ApiProperty } from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsOptional, IsPhoneNumber, IsUrl, ValidateNested } from 'class-validator';

import { TechnicianDto } from './technician.dto';

export class UserProfileDto implements Prisma.ProfileUpdateWithoutUserInput {
  @IsOptional()
  @ApiProperty()
  fullName?: string;

  @IsOptional()
  @ApiProperty()
  @IsUrl(undefined)
  profileImage?: string;
}
export class TechnicianWithoutProfile extends OmitType(TechnicianDto, ['profileImage'] as const) {}

export class UpdateProfileDto extends UserProfileDto {
  @ApiProperty()
  @IsOptional()
  @IsPhoneNumber()
  phoneNumber: string;

  @ApiProperty({ type: TechnicianWithoutProfile })
  @IsOptional()
  @ValidateNested()
  @Type(() => TechnicianWithoutProfile)
  technician: TechnicianWithoutProfile;
}

export class UpdateSettingsDto implements Prisma.SettingsUpdateInput {
  @IsOptional()
  @ApiProperty()
  enableNotifications?: boolean;

  @IsOptional()
  @ApiProperty()
  language?: string;

  @IsOptional()
  @ApiProperty()
  privacyPolicyAccepted?: boolean;
}

export class UpdateUserDto implements Prisma.UserUpdateInput {
  @IsOptional()
  @ApiProperty()
  phoneNumber?: string;

  // @IsOptional()
  // @ApiProperty()
  // email?: string;
}
