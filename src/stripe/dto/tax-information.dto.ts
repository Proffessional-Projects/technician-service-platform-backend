import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsBoolean, IsEnum, IsOptional, IsString, ValidateNested } from 'class-validator';
import { USTaxType } from 'src/common/enums/stripe';

class AddressDto {
  @ApiProperty()
  @IsString()
  streetAddress: string;

  @ApiProperty()
  @IsOptional()
  @IsString()
  apartmentSuite?: string;

  @ApiProperty()
  @IsString()
  city: string;

  @ApiProperty()
  @IsString()
  state: string;

  @ApiProperty()
  @IsString()
  zipCode: string;
}
export class TaxInformationDto {
  @ApiProperty()
  @IsString()
  businessName: string;

  @ApiProperty({ enum: USTaxType })
  @IsEnum(USTaxType, { message: 'Invalid tax type' })
  taxIdType: USTaxType;

  @ApiProperty()
  @IsString()
  taxId: string;

  @ApiProperty({ type: AddressDto })
  @ValidateNested({ each: true })
  @Type(() => AddressDto)
  address: AddressDto;

  @ApiProperty()
  @IsOptional()
  @IsBoolean()
  isExempt?: boolean;
}
