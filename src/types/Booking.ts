import { Booking_Action } from 'src/common/enums/booking';

export type AllowedBookingActions =
  | Booking_Action.REJECT
  | Booking_Action.EN_ROUTE
  | Booking_Action.IN_PROGRESS
  | Booking_Action.COMPLETED;
