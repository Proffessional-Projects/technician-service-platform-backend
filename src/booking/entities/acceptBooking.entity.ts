import { ApiProperty } from '@nestjs/swagger';

import { BookingEntity } from './booking.entity';

export class BookingActionEntity {
  constructor(
    partial: Partial<{
      message: string;
      booking: BookingEntity;
      success: boolean;
    }>,
  ) {
    Object.assign(this, partial);
  }
  @ApiProperty({ type: String })
  message: string;

  @ApiProperty({ type: Boolean })
  success: boolean;

  @ApiProperty({ type: BookingEntity })
  booking: BookingEntity;
}
