import { ApiProperty, OmitType } from '@nestjs/swagger';
import { Prisma, Role } from '@prisma/client';
import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsPhoneNumber,
  IsString,
  IsUrl,
  Matches,
} from 'class-validator';
import { AUTH_ERRORS, passwordRegex } from 'src/constants/errors/auth';

// Define a custom type for allowed role values
export const AllowedRoles = [Role.CUSTOMER, Role.TECHNICIAN, ''];
export class ProfileDto implements Pick<Prisma.ProfileCreateInput, 'fullName' | 'profileImage'> {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  fullName: string;

  @ApiProperty()
  @IsNotEmpty()
  @IsOptional()
  @IsUrl()
  profileImage: string;
}

export class SignupDto
  extends ProfileDto
  implements Omit<Prisma.UserCreateInput, 'authProvider' | 'profile' | 'readableId'>
{
  @ApiProperty()
  @IsEmail()
  @IsNotEmpty()
  email: string;

  @ApiProperty()
  @IsString()
  @Matches(passwordRegex, {
    message: AUTH_ERRORS.STRONG_PASSWORD,
  })
  password: string;

  @ApiProperty()
  @Transform(({ value }) => (value === '' ? undefined : value))
  @IsOptional()
  @IsPhoneNumber()
  phoneNumber: string;

  @ApiProperty({ enum: AllowedRoles })
  @IsString()
  @IsNotEmpty()
  @IsEnum(AllowedRoles, {
    message: AUTH_ERRORS.SIGNUP_ROLE_CONFLICT,
  })
  role: Role;
}

export class adminSignup extends OmitType(SignupDto, ['role', 'phoneNumber'] as const) {}
