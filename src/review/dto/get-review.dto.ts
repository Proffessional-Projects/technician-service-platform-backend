import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsObject, IsString, ValidateNested } from 'class-validator';

import { IncludeReviewsDto } from './include-review.dto';

export class GetReviewsByTechnicianDto {
  @IsString()
  @IsNotEmpty()
  @ApiProperty()
  technicianId: string;

  @IsObject()
  @ValidateNested()
  @ApiProperty({ type: IncludeReviewsDto })
  include: IncludeReviewsDto;
}

export class GetReviewByBookingDto {
  @IsString()
  @IsNotEmpty()
  @ApiProperty()
  bookingId: string;

  @IsObject()
  @ValidateNested()
  @ApiProperty({ type: IncludeReviewsDto })
  include: IncludeReviewsDto;
}
