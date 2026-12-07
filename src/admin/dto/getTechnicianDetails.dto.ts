import { ApiProperty } from '@nestjs/swagger';
import { IsString } from 'class-validator';

export class GetTechnicianDetailsDto {
  @ApiProperty({
    description: 'The user ID of the technician to fetch details for',
    example: '507f1f77bcf86cd799439011',
  })
  @IsString()
  userId: string;
}
