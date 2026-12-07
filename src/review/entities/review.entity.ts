import { ApiProperty } from '@nestjs/swagger';
import { Review } from '@prisma/client';

export class ReviewEntity implements Review {
  @ApiProperty()
  id: string;

  @ApiProperty()
  review: string;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;

  @ApiProperty()
  rating: number;

  @ApiProperty()
  bookingId: string;

  @ApiProperty()
  technicianId: string;
}
