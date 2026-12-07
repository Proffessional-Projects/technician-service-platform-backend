import { ApiProperty } from '@nestjs/swagger';
import type { AttachmentType, Booking, BookingDetails, Coordinates } from '@prisma/client';
import { Role } from '@prisma/client';
import { BookingStatus, ServiceCategory, Urgency } from '@prisma/client';

export class CoordinatesClass implements Coordinates {
  @ApiProperty({ description: 'Latitude of the location', example: '24.8607' })
  lat: string;

  @ApiProperty({ description: 'Longitude of the location', example: '67.0011' })
  lng: string;
}

export class AttachmentTypeClass implements AttachmentType {
  @ApiProperty({
    description: 'Filename of the attachment',
    example: 'fault_pic-1.jpg',
  })
  name: string;

  @ApiProperty({
    description: 'URL of the attachment',
    example: 'https://example.com/fault_pic-1.jpg',
  })
  url: string;
}

export class BookingDetailsClass implements BookingDetails {
  @ApiProperty()
  country: string;

  @ApiProperty()
  state: string;

  @ApiProperty()
  city: string;

  @ApiProperty({
    description: 'Type of machinery involved in the booking',
    example: 'Excavator',
  })
  machineryType: string;

  @ApiProperty({
    description: 'Repair issue described by the customer',
    example: 'Hydraulic leak',
  })
  repairIssue: string;

  @ApiProperty({
    description: 'Additional notes about the booking',
    example: 'Urgent repair required',
  })
  notes: string;

  @ApiProperty({
    enum: ServiceCategory,
    description: 'Category of service requested',
  })
  serviceCategory: ServiceCategory;

  @ApiProperty({ enum: Urgency, description: 'Urgency level of the booking' })
  urgency: Urgency;

  @ApiProperty({
    description: 'Address for the booking service',
    example: '123 Main Street, Karachi',
  })
  address: string;

  @ApiProperty({
    type: [AttachmentTypeClass],
    description: 'List of attachments related to the booking',
  })
  attachment: AttachmentTypeClass[];

  @ApiProperty({
    type: CoordinatesClass,
    description: 'Coordinates representing the location of the booking',
  })
  location: CoordinatesClass;
}

export class BookingEntity implements Booking {
  constructor(partial: Partial<BookingEntity>) {
    Object.assign(this, partial);
  }

  @ApiProperty()
  readableId: string;

  @ApiProperty()
  technicianNote: string;

  @ApiProperty({ enum: Role })
  cancelledBy: Role;

  @ApiProperty()
  id: string;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;

  @ApiProperty({ enum: BookingStatus, example: BookingStatus.BOOKING_CREATED })
  status: BookingStatus;

  @ApiProperty()
  customerId: string;

  @ApiProperty()
  technicianId: string;

  @ApiProperty({ type: BookingDetailsClass })
  bookingDetails: BookingDetailsClass;
}

export class PaginationEntity {
  @ApiProperty()
  page: number;

  @ApiProperty()
  limit: number;

  @ApiProperty()
  currentPage: number;

  @ApiProperty()
  totalPages: number;
}
export class AllBookingsEntity {
  constructor(partial: Partial<{ data: BookingEntity[]; meta: PaginationEntity }>) {
    Object.assign(this, partial);
  }
  @ApiProperty({ type: [BookingEntity] })
  data: BookingEntity[];

  @ApiProperty({ type: PaginationEntity })
  meta: PaginationEntity;
}
