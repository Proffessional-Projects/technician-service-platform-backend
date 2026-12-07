import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsOptional } from 'class-validator';

export class IncludingBookingDto {
  @ApiProperty({ default: false })
  @IsBoolean()
  @IsOptional()
  bookingInvoice: boolean = false;

  @ApiProperty({ default: false })
  @IsBoolean()
  @IsOptional()
  review: boolean = false;

  @ApiProperty({ default: false })
  @IsBoolean()
  @IsOptional()
  customer: boolean = false;

  @ApiProperty({ default: false })
  @IsBoolean()
  @IsOptional()
  technician: boolean = false;
}
