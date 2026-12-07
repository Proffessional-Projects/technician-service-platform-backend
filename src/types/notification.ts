export const NOTIFICATION_MESSAGE = {
  TECHNICIAN_ASSIGN: (name: string) => `Technician ${name} assigned to your job.`,
  BOOKING_CANCEL: (id: string, name: string) => `Booking ${id} canceled by ${name}.`,
  BOOKING_ACCEPTED: (id: string, name: string) => `Booking ${id} accepted by ${name}.`,
  BOOKING_ACTION: (id: string, techName: string, status: string) =>
    `Technician ${techName} mark Booking ${id} as ${status}.`,
  OFFER_CREATED: (id: string, techName: string) =>
    `Technician ${techName} offer you for booking ${id}.`,
  OFFER_ACCEPTED: (id: string, customerName: string) =>
    `Customer ${customerName} accepted your offer for booking ${id}.`,
};
