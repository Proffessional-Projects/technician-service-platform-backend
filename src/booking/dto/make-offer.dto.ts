import { ApiProperty } from '@nestjs/swagger';
import { Offer, PricingType } from '@prisma/client';
import { IsEnum, IsNotEmpty, IsNumber, IsOptional, IsString } from 'class-validator';

export class MakeOfferDto implements Pick<Offer, 'bookingId' | 'arrivalDateTime'> {
  @ApiProperty({ description: 'The ID of the booking', example: '60d21b4667d0d8992e610c85' })
  @IsString()
  @IsNotEmpty()
  bookingId: string;

  @ApiProperty({ enum: PricingType })
  @IsEnum(PricingType)
  pricingType: PricingType;

  @ApiProperty({ description: 'Offered price in $', example: 100.5 })
  @IsOptional()
  @IsNumber()
  price: number;

  @ApiProperty({ description: 'Offered price in $', example: 100.5 })
  @IsOptional()
  @IsNumber()
  hourlyRate?: number;

  @ApiProperty({ required: false, nullable: true })
  @IsOptional()
  @IsString()
  note: string;

  @ApiProperty({ description: 'Arrival DateTime', example: '2023-09-01T10:00:00Z' })
  @IsNotEmpty()
  arrivalDateTime: Date;
}
