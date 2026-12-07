import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class UpdateAccountDto {
  @IsString()
  @IsNotEmpty()
  @ApiProperty({ type: String })
  account: string;
}
