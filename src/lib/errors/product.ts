/**
 * Product-specific error handling utilities
 */

export class ProductError extends Error {
  public readonly code: string;
  public readonly statusCode: number;
  public readonly field?: string;

  constructor(message: string, code: string, statusCode: number = 400, field?: string) {
    super(message);
    this.name = 'ProductError';
    this.code = code;
    this.statusCode = statusCode;
    this.field = field;
  }
}

// Product error codes
export const PRODUCT_ERROR_CODES = {
  // Authentication errors
  UNAUTHORIZED: 'UNAUTHORIZED',
  
  // Validation errors
  INVALID_NAME: 'INVALID_NAME',
  INVALID_DESCRIPTION: 'INVALID_DESCRIPTION',
  INVALID_PRICE: 'INVALID_PRICE',
  INVALID_CURRENCY: 'INVALID_CURRENCY',
  INVALID_FORMAT: 'INVALID_FORMAT',
  
  // Business logic errors
  PRODUCT_NOT_FOUND: 'PRODUCT_NOT_FOUND',
  PRODUCT_IN_USE: 'PRODUCT_IN_USE',
  DUPLICATE_PRODUCT: 'DUPLICATE_PRODUCT',
  
  // System errors
  DATABASE_ERROR: 'DATABASE_ERROR',
  UNKNOWN_ERROR: 'UNKNOWN_ERROR',
  RATE_LIMIT_EXCEEDED: 'RATE_LIMIT_EXCEEDED',
} as const;

/**
 * Creates standardized error responses
 */
export const createErrorResponse = (error: ProductError | Error) => {
  if (error instanceof ProductError) {
    return {
      error: error.message,
      code: error.code,
      field: error.field,
      status: error.statusCode,
      success: false,
    };
  }

  // Handle unknown errors
  console.error('Unknown product error:', error);
  return {
    error: 'An unexpected error occurred',
    code: PRODUCT_ERROR_CODES.UNKNOWN_ERROR,
    status: 500,
    success: false,
  };
};

/**
 * Wraps async functions with error handling
 */
export const withErrorHandling = <T extends any[], R>(
  fn: (...args: T) => Promise<R>
) => {
  return async (...args: T): Promise<R | ReturnType<typeof createErrorResponse>> => {
    try {
      return await fn(...args);
    } catch (error) {
      return createErrorResponse(error as Error);
    }
  };
};

/**
 * Checks if a product is in use by active webinars
 */
export const checkProductInUse = async (productId: string, prismaClient: any): Promise<boolean> => {
  try {
    const webinarCount = await prismaClient.webinar.count({
      where: {
        productId: productId,
        deletedAt: null,
        webinarStatus: {
          in: ["SCHEDULED", "WAITING_ROOM", "LIVE"],
        },
      },
    });

    return webinarCount > 0;
  } catch (error) {
    console.error('Error checking product usage:', error);
    throw new ProductError(
      'Failed to check product usage',
      PRODUCT_ERROR_CODES.DATABASE_ERROR,
      500
    );
  }
};

/**
 * Checks if a product name is already in use by the same user
 */
export const checkDuplicateProductName = async (
  userId: string,
  productName: string,
  excludeProductId?: string,
  prismaClient?: any
): Promise<boolean> => {
  try {
    const existingProduct = await prismaClient.product.findFirst({
      where: {
        userId: userId,
        name: {
          equals: productName.trim(),
          mode: 'insensitive',
        },
        deletedAt: null,
        ...(excludeProductId && { id: { not: excludeProductId } }),
      },
    });

    return !!existingProduct;
  } catch (error) {
    console.error('Error checking duplicate product name:', error);
    throw new ProductError(
      'Failed to check product name availability',
      PRODUCT_ERROR_CODES.DATABASE_ERROR,
      500
    );
  }
};

/**
 * Maps Prisma errors to ProductError instances
 */
export const mapPrismaError = (error: any): ProductError => {
  // Handle Prisma unique constraint violations
  if (error.code === 'P2002') {
    return new ProductError(
      'A product with this name already exists',
      PRODUCT_ERROR_CODES.DUPLICATE_PRODUCT,
      409
    );
  }

  // Handle Prisma record not found
  if (error.code === 'P2025') {
    return new ProductError(
      'Product not found',
      PRODUCT_ERROR_CODES.PRODUCT_NOT_FOUND,
      404
    );
  }

  // Handle other database errors
  return new ProductError(
    'Database operation failed',
    PRODUCT_ERROR_CODES.DATABASE_ERROR,
    500
  );
};