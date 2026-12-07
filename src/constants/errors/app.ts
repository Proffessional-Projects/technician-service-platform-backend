export const APP_ERRORS = {
  // General Errors
  INTERNAL_SERVER_ERROR: 'An error occurred while processing the request.',
  NOT_FOUND: (entity: string) => `${entity} not found.`,
  DUPLICATE_ENTRY: 'The entry already exists. Duplicate entries are not allowed.',
  VALIDATION_ERROR: 'Validation failed. Please check your input and try again.',
  PERMISSION_DENIED: 'You do not have permission to perform this action.',

  // Create Errors
  CREATE_FAILED: (entity: string) => `Failed to create ${entity}. Please try again later.`,

  // Read Errors
  READ_FAILED: (entity: string) => `Failed to retrieve ${entity}. Please try again later.`,

  // Update Errors
  UPDATE_FAILED: (entity: string) => `Failed to update ${entity}. Please try again later.`,
  UPDATE_CONFLICT: (entity: string) =>
    `Update conflict detected for ${entity}. Please refresh and try again.`,

  // Delete Errors
  DELETE_FAILED: (entity: string) => `Failed to delete ${entity}. Please try again later.`,
  DELETE_RESTRICTED: (entity: string) =>
    `${entity} cannot be deleted because it is referenced in other records.`,

  // Authentication & Authorization Errors
  UNAUTHORIZED: 'Authentication required. Please log in.',
  FORBIDDEN: 'You do not have the required permissions to access this resource.',

  // Database-Specific Errors
  DATABASE_ERROR: 'A database error occurred. Please contact support.',
  INVALID_ID: 'Invalid ID provided.',
};
