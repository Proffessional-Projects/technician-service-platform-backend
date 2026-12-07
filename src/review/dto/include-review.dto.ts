import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsOptional } from 'class-validator';

export class IncludeReviewsDto {
  @ApiProperty({ default: false })
  @IsBoolean()
  @IsOptional()
  booking: boolean = false;

  @ApiProperty({ default: false })
  @IsBoolean()
  @IsOptional()
  technician: boolean = false;
}
