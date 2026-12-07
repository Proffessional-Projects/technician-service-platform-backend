import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class SuspendUserDto {
  @ApiProperty({
    description: 'The reason for suspending the user',
    required: true,
  })
  @IsString()
  @IsNotEmpty()
  reason: string;
}

export class UnsuspendUserDto {
  @ApiProperty({
    description: 'Optional note for unsuspending the user',
    required: false,
  })
  @IsString()
  @IsOptional()
  note?: string;
}
