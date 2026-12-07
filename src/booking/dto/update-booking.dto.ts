import { PartialType } from '@nestjs/mapped-types';
import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsOptional, ValidateNested } from 'class-validator';

import { BookingDetailsDto, CreateBookingDto } from './create-booking.dto';

export class UpdateBookingDto extends PartialType(CreateBookingDto) {
  @ValidateNested({ each: true })
  @Type(() => PartialType(BookingDetailsDto))
  @IsOptional()
  @ApiProperty({ type: BookingDetailsDto })
  bookingDetails: BookingDetailsDto;
}
