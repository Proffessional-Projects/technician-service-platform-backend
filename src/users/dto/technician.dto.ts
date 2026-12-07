import { ApiProperty } from '@nestjs/swagger';
import { AttachmentType, Prisma, ServiceCategory } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsString,
  IsUrl,
  ValidateNested,
} from 'class-validator';

export class AttachmentDto implements AttachmentType {
  @ApiProperty()
  @IsString()
  name: string;

  @ApiProperty()
  @IsString()
  url: string;
}

export class TechnicianDto implements Omit<Prisma.TechnicianCreateInput, 'user'> {
  @ApiProperty({ enum: ServiceCategory, isArray: true })
  @IsEnum(ServiceCategory, { each: true })
  @IsArray()
  skillSet: ServiceCategory[];

  @ApiProperty({ type: AttachmentDto, isArray: true })
  @IsArray()
  @Type(() => AttachmentDto)
  @ValidateNested({ each: true })
  certificatesDocs: AttachmentType[];

  @ApiProperty({ type: AttachmentDto, isArray: true })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AttachmentDto)
  experienceDocs: AttachmentType[];

  @ApiProperty({ example: 'AMERICA' })
  @IsString()
  @IsNotEmpty()
  country: string;

  @ApiProperty({ example: 'TEXAS' })
  @IsString()
  @IsNotEmpty()
  state: string;

  @ApiProperty({ example: 'San Benito' })
  @IsString()
  @IsNotEmpty()
  city: string;

  @ApiProperty()
  @IsUrl()
  profileImage: string;

  @ApiProperty({ example: '20', default: 10 })
  @IsNumber()
  hourlyRate: number;
}
