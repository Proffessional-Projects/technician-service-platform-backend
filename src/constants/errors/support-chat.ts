export enum SUPPORT_CHAT_ERRORS {
  UNAUTHORIZED = 'You are not authorized to perform this action.',
  NO_ADMIN_AVAILABLE = 'No admin is available at the moment. Please try again later.',
  CHAT_NOT_FOUND = 'Support chat not found.',
  INVALID_STATUS = 'Invalid chat status provided.',
  INVALID_PARTICIPANT = 'You are not a participant in this chat.',
  CHAT_CLOSED = 'This support chat has been closed.',
  MESSAGE_FAILED = 'Failed to send message.',
  INVALID_BOOKING = 'Invalid booking ID provided.',
  ALREADY_HAS_ACTIVE_CHAT = 'You already have an active support chat for this booking.',
}
