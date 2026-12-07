import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsString } from 'class-validator';
import { Offer_Status } from 'src/common/enums/offer';

export class OfferActionDto {
  @IsNotEmpty()
  @IsString()
  @ApiProperty({ type: String })
  offerId: string;

  @IsNotEmpty()
  @IsEnum(Offer_Status)
  @ApiProperty({ enum: Offer_Status })
  action: Offer_Status;
}
