import { ServiceCategory, Urgency } from '@prisma/client';

export const BOOKING_ERRORS = {
  SERVICE_CATEGORY_INVALID:
    'serviceCategory should be one of the following: ' + Object.values(ServiceCategory).join(', '),
  URGENCY_INVALID: 'urgency should be one of the following: ' + Object.values(Urgency).join(', '),
  DUPLICATE_OFFER: 'Duplicate offer detected',
  BOOKING_ALREADY_CONFIRMED: 'Booking already confirmed',
  OFFER_NOT_FOUND: 'Offer not found',
  ACCEPTED_OFFER: 'Modification of an accepted offer is not allowed',
  CONFIRMED_BOOKING: 'Booking Already Confirmed',
  CANCEL_ACTION: 'Action not allowed as the process is already underway',
  NOT_CONFIRMED: 'Booking is not confirmed yet',
  PENDING_PAYMENT: 'an invoice has already been generated for this booking',
  INVALID_STATUS: (status: string) => `Invalid booking status: ${status}`,
};
