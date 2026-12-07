import { ApiProperty } from '@nestjs/swagger';
import { BookingStatus, Role } from '@prisma/client';
import { IsEnum, IsOptional } from 'class-validator';

export class SearchFiltersDto {
  @ApiProperty({
    description: 'Filter by user role',
    enum: Role,
    required: false,
  })
  @IsOptional()
  @IsEnum(Role)
  role?: Role;

  @ApiProperty({
    description: 'Filter by booking status',
    enum: BookingStatus,
    required: false,
  })
  @IsOptional()
  @IsEnum(BookingStatus)
  status?: BookingStatus;
}
