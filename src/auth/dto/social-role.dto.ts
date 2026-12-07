import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsString } from 'class-validator';

export class SocialRoleDto {
  @ApiProperty({ description: 'Social login access token' })
  @IsString()
  @IsNotEmpty()
  token: string;

  @ApiProperty({
    enum: ['google', 'facebook', 'apple'],
    description: 'Social login provider',
  })
  @IsEnum(['google', 'facebook', 'apple'])
  provider: 'google' | 'facebook' | 'apple';
}
