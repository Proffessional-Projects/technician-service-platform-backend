import { ApiProperty } from '@nestjs/swagger';
import {
  AttachmentType,
  // AttachmentType,
  BookingDetails,
  Coordinates,
  ServiceCategory,
  Urgency,
} from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsArray,
  // IsArray,
  IsEnum,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  IsUrl,
  ValidateNested,
} from 'class-validator';
import { BOOKING_ERRORS } from 'src/constants/errors/Booking';

export class CoordinatesDto implements Coordinates {
  @IsString()
  @IsNotEmpty()
  @ApiProperty({ example: '24.8607' })
  lat: string;

  @IsString()
  @IsNotEmpty()
  @ApiProperty({ example: '67.0011' })
  lng: string;
}

export class AttachmentDto implements AttachmentType {
  @IsString()
  @IsNotEmpty()
  @ApiProperty({
    example: 'fault_pic-1.jpg',
  })
  name: string;

  @IsUrl()
  @IsNotEmpty()
  @ApiProperty({
    example: 'https://example.com/fault_pic-1.jpg',
  })
  url: string;
}

export class BookingDetailsDto implements BookingDetails {
  @ApiProperty({
    description: 'attachment Documents',
    type: [AttachmentDto],
    required: false,
  })
  @IsArray()
  @ValidateNested({ each: true })
  @IsOptional()
  @Type(() => AttachmentDto)
  attachment: AttachmentDto[];

  @IsString()
  @IsNotEmpty()
  @ApiProperty({
    example: 'Excavator',
  })
  machineryType: string;

  @IsString()
  @IsNotEmpty()
  @ApiProperty({
    example: 'Hydraulic leak',
  })
  repairIssue: string;

  @IsString()
  @ApiProperty({
    example: 'Urgent repair required',
  })
  notes: string;

  @IsEnum(ServiceCategory, {
    message: BOOKING_ERRORS.SERVICE_CATEGORY_INVALID,
  })
  @ApiProperty({ enum: ServiceCategory })
  serviceCategory: ServiceCategory;

  @ApiProperty({ enum: Urgency })
  @IsEnum(Urgency, {
    message: BOOKING_ERRORS.URGENCY_INVALID,
  })
  urgency: Urgency;

  @IsNotEmpty()
  @IsObject()
  @ValidateNested()
  @Type(() => CoordinatesDto)
  @ApiProperty({ type: CoordinatesDto })
  location: CoordinatesDto;

  @IsString()
  @IsNotEmpty()
  @ApiProperty({ example: '123 Main Street, Karachi' })
  address: string;

  @IsString()
  @IsNotEmpty()
  @ApiProperty({ example: 'Pakistan' })
  country: string;

  @IsString()
  @IsNotEmpty()
  @ApiProperty({ example: 'Sindh' })
  state: string;

  @IsString()
  @IsNotEmpty()
  @ApiProperty({ example: 'Karachi' })
  city: string;
}

export class CreateBookingDto {
  @ApiProperty({ type: BookingDetailsDto })
  @IsNotEmpty()
  @IsObject()
  @ValidateNested()
  bookingDetails: BookingDetailsDto;
}
