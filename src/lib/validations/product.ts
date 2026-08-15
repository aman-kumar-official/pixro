/**
 * Product validation utilities
 * Provides comprehensive validation for product data
 */

export interface ProductValidationError {
  field: string;
  message: string;
  code: string;
}

export interface ProductData {
  name: string;
  description?: string;
  price: number;
  currency?: string;
  isActive?: boolean;
}

export interface ValidationResult {
  isValid: boolean;
  errors: ProductValidationError[];
}

// Validation constants
export const VALIDATION_RULES = {
  NAME: {
    MIN_LENGTH: 1,
    MAX_LENGTH: 100,
  },
  DESCRIPTION: {
    MAX_LENGTH: 500,
  },
  PRICE: {
    MIN_VALUE: 0.01,
    MAX_VALUE: 999999.99,
  },
  CURRENCY: {
    ALLOWED_CURRENCIES: ['INR', 'USD', 'EUR'],
  },
} as const;

// Error codes for consistent error handling
export const ERROR_CODES = {
  REQUIRED_FIELD: 'REQUIRED_FIELD',
  INVALID_LENGTH: 'INVALID_LENGTH',
  INVALID_FORMAT: 'INVALID_FORMAT',
  INVALID_VALUE: 'INVALID_VALUE',
  INVALID_CURRENCY: 'INVALID_CURRENCY',
} as const;

/**
 * Validates product name
 */
export const validateProductName = (name: string): ProductValidationError[] => {
  const errors: ProductValidationError[] = [];

  if (!name || !name.trim()) {
    errors.push({
      field: 'name',
      message: 'Product name is required',
      code: ERROR_CODES.REQUIRED_FIELD,
    });
    return errors;
  }

  const trimmedName = name.trim();

  if (trimmedName.length < VALIDATION_RULES.NAME.MIN_LENGTH) {
    errors.push({
      field: 'name',
      message: 'Product name cannot be empty',
      code: ERROR_CODES.INVALID_LENGTH,
    });
  }

  if (trimmedName.length > VALIDATION_RULES.NAME.MAX_LENGTH) {
    errors.push({
      field: 'name',
      message: `Product name cannot exceed ${VALIDATION_RULES.NAME.MAX_LENGTH} characters`,
      code: ERROR_CODES.INVALID_LENGTH,
    });
  }

  // Check for invalid characters (basic sanitization)
  const invalidChars = /[<>]/;
  if (invalidChars.test(trimmedName)) {
    errors.push({
      field: 'name',
      message: 'Product name contains invalid characters',
      code: ERROR_CODES.INVALID_FORMAT,
    });
  }

  return errors;
};

/**
 * Validates product description
 */
export const validateProductDescription = (description?: string): ProductValidationError[] => {
  const errors: ProductValidationError[] = [];

  if (description && description.length > VALIDATION_RULES.DESCRIPTION.MAX_LENGTH) {
    errors.push({
      field: 'description',
      message: `Description cannot exceed ${VALIDATION_RULES.DESCRIPTION.MAX_LENGTH} characters`,
      code: ERROR_CODES.INVALID_LENGTH,
    });
  }

  return errors;
};

/**
 * Validates product price
 */
export const validateProductPrice = (price: number): ProductValidationError[] => {
  const errors: ProductValidationError[] = [];

  if (price === undefined || price === null) {
    errors.push({
      field: 'price',
      message: 'Price is required',
      code: ERROR_CODES.REQUIRED_FIELD,
    });
    return errors;
  }

  if (isNaN(price)) {
    errors.push({
      field: 'price',
      message: 'Price must be a valid number',
      code: ERROR_CODES.INVALID_FORMAT,
    });
    return errors;
  }

  if (price < VALIDATION_RULES.PRICE.MIN_VALUE) {
    errors.push({
      field: 'price',
      message: `Price must be at least ₹${VALIDATION_RULES.PRICE.MIN_VALUE}`,
      code: ERROR_CODES.INVALID_VALUE,
    });
  }

  if (price > VALIDATION_RULES.PRICE.MAX_VALUE) {
    errors.push({
      field: 'price',
      message: `Price cannot exceed ₹${VALIDATION_RULES.PRICE.MAX_VALUE}`,
      code: ERROR_CODES.INVALID_VALUE,
    });
  }

  // Check for too many decimal places
  const decimalPlaces = (price.toString().split('.')[1] || '').length;
  if (decimalPlaces > 2) {
    errors.push({
      field: 'price',
      message: 'Price cannot have more than 2 decimal places',
      code: ERROR_CODES.INVALID_FORMAT,
    });
  }

  return errors;
};

/**
 * Validates product currency
 */
export const validateProductCurrency = (currency?: string): ProductValidationError[] => {
  const errors: ProductValidationError[] = [];

  if (currency && !VALIDATION_RULES.CURRENCY.ALLOWED_CURRENCIES.includes(currency as any)) {
    errors.push({
      field: 'currency',
      message: `Currency must be one of: ${VALIDATION_RULES.CURRENCY.ALLOWED_CURRENCIES.join(', ')}`,
      code: ERROR_CODES.INVALID_CURRENCY,
    });
  }

  return errors;
};

/**
 * Comprehensive product validation
 */
export const validateProduct = (productData: ProductData): ValidationResult => {
  const allErrors: ProductValidationError[] = [];

  // Validate each field
  allErrors.push(...validateProductName(productData.name));
  allErrors.push(...validateProductDescription(productData.description));
  allErrors.push(...validateProductPrice(productData.price));
  allErrors.push(...validateProductCurrency(productData.currency));

  return {
    isValid: allErrors.length === 0,
    errors: allErrors,
  };
};

/**
 * Formats validation errors for display
 */
export const formatValidationErrors = (errors: ProductValidationError[]): Record<string, string> => {
  const formattedErrors: Record<string, string> = {};
  
  errors.forEach(error => {
    formattedErrors[error.field] = error.message;
  });

  return formattedErrors;
};

/**
 * Sanitizes product data before saving
 */
export const sanitizeProductData = (productData: ProductData): ProductData => {
  return {
    name: productData.name.trim(),
    description: productData.description?.trim() || undefined,
    price: Math.round(productData.price * 100) / 100, // Round to 2 decimal places
    currency: productData.currency || 'INR',
    isActive: productData.isActive ?? true,
  };
};