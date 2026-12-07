import { ApiProperty } from '@nestjs/swagger';
import { IsString } from 'class-validator';

export class SoftDeleteUserDto {
  @ApiProperty({
    description: 'The ID of the user to soft delete',
    example: '507f1f77bcf86cd799439011',
  })
  @IsString()
  userId: string;
}
