import { ApiProperty } from '@nestjs/swagger';
import { Offer } from '@prisma/client';
import { IsNotEmpty, IsNumber, IsOptional, IsString } from 'class-validator';

export class UpdateOfferDto implements Pick<Offer, 'price' | 'arrivalDateTime'> {
  @ApiProperty({ description: 'Offered price in $', example: 100.5 })
  @IsNumber()
  @IsNotEmpty()
  price: number;

  @ApiProperty({
    description: 'Optional note for the offer',
    example: 'Arriving with necessary tools',
    required: false,
  })
  @IsString()
  @IsOptional()
  note?: string;

  @ApiProperty({ description: 'Arrival DateTime', example: '2023-09-01T10:00:00Z' })
  @IsNotEmpty()
  arrivalDateTime: Date;
}
