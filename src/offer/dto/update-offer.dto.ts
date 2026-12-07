import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';
import { UpdateOfferDto } from 'src/booking/dto/update-offer.dto';

export class UpdateDto extends UpdateOfferDto {
  @ApiProperty({ description: 'The ID of the user', example: '60d21b4667d0d8992e610c85' })
  @IsString()
  @IsNotEmpty()
  userId: string;
}
