/**
 * UPI QR Code specific error handling utilities
 */

export class UpiQrError extends Error {
  public readonly code: string;
  public readonly statusCode: number;
  public readonly field?: string;

  constructor(message: string, code: string, statusCode: number = 400, field?: string) {
    super(message);
    this.name = 'UpiQrError';
    this.code = code;
    this.statusCode = statusCode;
    this.field = field;
  }
}

// UPI QR error codes
export const UPI_QR_ERROR_CODES = {
  // Authentication errors
  UNAUTHORIZED: 'UNAUTHORIZED',
  
  // File validation errors
  INVALID_FILE_TYPE: 'INVALID_FILE_TYPE',
  FILE_TOO_LARGE: 'FILE_TOO_LARGE',
  INVALID_FILE: 'INVALID_FILE',
  REQUIRED_FILE: 'REQUIRED_FILE',
  
  // File system errors
  UPLOAD_FAILED: 'UPLOAD_FAILED',
  DELETE_FAILED: 'DELETE_FAILED',
  FILE_NOT_FOUND: 'FILE_NOT_FOUND',
  
  // System errors
  DATABASE_ERROR: 'DATABASE_ERROR',
  UNKNOWN_ERROR: 'UNKNOWN_ERROR',
  RATE_LIMIT_EXCEEDED: 'RATE_LIMIT_EXCEEDED',
} as const;

/**
 * Creates standardized error responses
 */
export const createErrorResponse = (error: UpiQrError | Error) => {
  if (error instanceof UpiQrError) {
    return {
      error: error.message,
      code: error.code,
      field: error.field,
      status: error.statusCode,
      success: false,
    };
  }

  // Handle unknown errors
  console.error('Unknown UPI QR error:', error);
  return {
    error: 'An unexpected error occurred',
    code: UPI_QR_ERROR_CODES.UNKNOWN_ERROR,
    status: 500,
    success: false,
  };
};

/**
 * Maps Prisma errors to UPI QR errors
 */
export const mapPrismaError = (error: any): UpiQrError => {
  if (error.code === 'P2002') {
    return new UpiQrError(
      'Database constraint violation',
      UPI_QR_ERROR_CODES.DATABASE_ERROR,
      409
    );
  }

  if (error.code === 'P2025') {
    return new UpiQrError(
      'Record not found',
      UPI_QR_ERROR_CODES.FILE_NOT_FOUND,
      404
    );
  }

  return new UpiQrError(
    'Database operation failed',
    UPI_QR_ERROR_CODES.DATABASE_ERROR,
    500
  );
};