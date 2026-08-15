/**
 * UPI QR Code validation utilities
 * Provides comprehensive validation for UPI QR code file uploads
 */

export interface UpiQrValidationError {
  field: string;
  message: string;
  code: string;
}

export interface ValidationResult {
  isValid: boolean;
  errors: UpiQrValidationError[];
}

// Validation constants
export const VALIDATION_RULES = {
  FILE: {
    MAX_SIZE: 5 * 1024 * 1024, // 5MB
    ALLOWED_TYPES: ['image/png', 'image/jpg', 'image/jpeg'],
    ALLOWED_EXTENSIONS: ['.png', '.jpg', '.jpeg'],
  },
} as const;

// Error codes for consistent error handling
export const ERROR_CODES = {
  REQUIRED_FIELD: 'REQUIRED_FIELD',
  INVALID_FILE_TYPE: 'INVALID_FILE_TYPE',
  FILE_TOO_LARGE: 'FILE_TOO_LARGE',
  INVALID_FILE: 'INVALID_FILE',
} as const;

/**
 * Validates uploaded file for UPI QR code
 */
export const validateUpiQrFile = (file: File): ValidationResult => {
  const errors: UpiQrValidationError[] = [];

  if (!file) {
    errors.push({
      field: 'file',
      message: 'QR code image is required',
      code: ERROR_CODES.REQUIRED_FIELD,
    });
    return { isValid: false, errors };
  }

  // Check file type
  if (!VALIDATION_RULES.FILE.ALLOWED_TYPES.includes(file.type)) {
    errors.push({
      field: 'file',
      message: 'File must be a PNG, JPG, or JPEG image',
      code: ERROR_CODES.INVALID_FILE_TYPE,
    });
  }

  // Check file size
  if (file.size > VALIDATION_RULES.FILE.MAX_SIZE) {
    errors.push({
      field: 'file',
      message: `File size must be less than ${VALIDATION_RULES.FILE.MAX_SIZE / (1024 * 1024)}MB`,
      code: ERROR_CODES.FILE_TOO_LARGE,
    });
  }

  // Check file extension
  const fileName = file.name.toLowerCase();
  const hasValidExtension = VALIDATION_RULES.FILE.ALLOWED_EXTENSIONS.some(ext => 
    fileName.endsWith(ext)
  );

  if (!hasValidExtension) {
    errors.push({
      field: 'file',
      message: 'File must have a valid image extension (.png, .jpg, .jpeg)',
      code: ERROR_CODES.INVALID_FILE_TYPE,
    });
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
};

/**
 * Formats validation errors for display
 */
export const formatValidationErrors = (errors: UpiQrValidationError[]): Record<string, string> => {
  const formattedErrors: Record<string, string> = {};
  
  errors.forEach(error => {
    formattedErrors[error.field] = error.message;
  });

  return formattedErrors;
};

/**
 * Generates a unique filename for the uploaded QR code
 */
export const generateQrCodeFilename = (userId: string, originalFilename: string): string => {
  const timestamp = Date.now();
  const extension = originalFilename.split('.').pop()?.toLowerCase() || 'png';
  return `upi-qr-${userId}-${timestamp}.${extension}`;
};