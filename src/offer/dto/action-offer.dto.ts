import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';
import { OfferActionDto } from 'src/booking/dto/offer-action.dto';

export class ActionOfferDto extends OfferActionDto {
  @ApiProperty({ description: 'The ID of the user', example: '60d21b4667d0d8992e610c85' })
  @IsString()
  @IsNotEmpty()
  userId: string;
}
