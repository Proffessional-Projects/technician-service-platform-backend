import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { Booking_Action } from 'src/common/enums/booking';
import { AllowedBookingActions } from 'src/types/Booking';

import { CoordinatesClass } from '../entities/booking.entity';

export class BookingActionDto {
  @IsNotEmpty()
  @IsString()
  @ApiProperty({ type: String })
  jobId: string;

  @IsNotEmpty()
  @IsEnum(Booking_Action, { message: 'Invalid action' })
  @ApiProperty({
    enum: Booking_Action,
  })
  action: AllowedBookingActions;

  @IsOptional() // Allow it to be optional for other actions
  @ApiProperty({
    type: CoordinatesClass,
    description: 'Coordinates representing the location of the booking',
    required: false,
  })
  location: CoordinatesClass;
}

export class CancelBookingDto {
  @IsNotEmpty()
  @IsString()
  @ApiProperty({ type: String })
  id: string;

  @IsNotEmpty()
  @IsString()
  @ApiProperty({ type: String })
  reason: string;

  @IsOptional()
  @ApiProperty({
    required: false,
    description: 'Do you want to permanent deletion of booking',
    type: Boolean,
  })
  isCancel: boolean;
}
