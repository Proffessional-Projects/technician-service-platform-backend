import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';
import { MakeOfferDto } from 'src/booking/dto/make-offer.dto';

export class CreateOfferDto extends MakeOfferDto {
  @ApiProperty({ description: 'The ID of the user', example: '60d21b4667d0d8992e610c85' })
  @IsString()
  @IsNotEmpty()
  userId: string;

  @ApiProperty({ description: 'The Name of the user', example: 'John Doe' })
  @IsString()
  @IsNotEmpty()
  fullName: string;
}
