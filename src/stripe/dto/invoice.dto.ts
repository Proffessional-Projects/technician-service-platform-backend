import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsDate,
  IsOptional,
  IsPositive,
  IsString,
  ValidateNested,
} from 'class-validator';

export class LineItemDto {
  @ApiProperty()
  @IsPositive()
  amount: number;

  @ApiProperty()
  @IsString()
  description: string;

  @ApiProperty()
  @IsPositive()
  rate: number;

  @ApiProperty()
  @IsPositive()
  @IsOptional()
  quantity: number;

  @ApiProperty()
  @IsPositive()
  @IsOptional()
  hours: number;
}
export class InvoiceDto {
  @ApiProperty()
  @IsString()
  bookingId: string;

  @ApiProperty()
  @IsDate()
  dueDate: Date;

  @ApiProperty({ type: [LineItemDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => LineItemDto)
  lineItems: LineItemDto[];

  @ApiProperty()
  @IsBoolean()
  taxExempted: boolean;
}
