"use server";

import { prismaClient } from "@/lib/prismaClient";
import { onAuthenticateUser } from "./auth";
import { Product } from "../../prisma/generated/client";
import { 
  validateProduct, 
  sanitizeProductData, 
  formatValidationErrors,
  ProductData 
} from "@/lib/validations/product";
import { 
  ProductError, 
  PRODUCT_ERROR_CODES, 
  createErrorResponse, 
  checkProductInUse, 
  checkDuplicateProductName,
  mapPrismaError 
} from "@/lib/errors/product";
import { checkRateLimit } from "@/lib/utils/rate-limit";

// ✅ Create a new product
export const createProduct = async (productData: ProductData) => {
  try {
    const currentUser = await onAuthenticateUser();

    if (!currentUser.user) {
      throw new ProductError(
        "User not authenticated",
        PRODUCT_ERROR_CODES.UNAUTHORIZED,
        401
      );
    }

    // Check rate limit
    const rateLimitCheck = checkRateLimit(currentUser.user.id, 'PRODUCT_CREATE');
    if (!rateLimitCheck.allowed) {
      throw new ProductError(
        "Too many requests. Please try again later.",
        PRODUCT_ERROR_CODES.RATE_LIMIT_EXCEEDED,
        429
      );
    }

    // Validate product data
    const validation = validateProduct(productData);
    if (!validation.isValid) {
      return {
        error: "Validation failed",
        validationErrors: formatValidationErrors(validation.errors),
        status: 400,
        success: false,
      };
    }

    // Sanitize the data
    const sanitizedData = sanitizeProductData(productData);

    // Check for duplicate product name
    const isDuplicate = await checkDuplicateProductName(
      currentUser.user.id,
      sanitizedData.name,
      undefined,
      prismaClient
    );

    if (isDuplicate) {
      throw new ProductError(
        "A product with this name already exists",
        PRODUCT_ERROR_CODES.DUPLICATE_PRODUCT,
        409,
        "name"
      );
    }

    const product = await prismaClient.product.create({
      data: {
        name: sanitizedData.name,
        description: sanitizedData.description,
        price: sanitizedData.price,
        currency: sanitizedData.currency,
        userId: currentUser.user.id,
        isActive: sanitizedData.isActive,
      },
    });

    return {
      product,
      status: 201,
      success: true,
    };
  } catch (error) {
    if (error instanceof ProductError) {
      return createErrorResponse(error);
    }
    
    // Handle Prisma errors
    if (error && typeof error === 'object' && 'code' in error) {
      return createErrorResponse(mapPrismaError(error));
    }

    console.error("Error creating product:", error);
    return createErrorResponse(
      new ProductError(
        "Failed to create product",
        PRODUCT_ERROR_CODES.UNKNOWN_ERROR,
        500
      )
    );
  }
};

// ✅ Update an existing product
export const updateProduct = async (
  productId: string,
  updateData: Partial<ProductData>
) => {
  try {
    const currentUser = await onAuthenticateUser();

    if (!currentUser.user) {
      throw new ProductError(
        "User not authenticated",
        PRODUCT_ERROR_CODES.UNAUTHORIZED,
        401
      );
    }

    // Check rate limit
    const rateLimitCheck = checkRateLimit(currentUser.user.id, 'PRODUCT_UPDATE');
    if (!rateLimitCheck.allowed) {
      throw new ProductError(
        "Too many requests. Please try again later.",
        PRODUCT_ERROR_CODES.RATE_LIMIT_EXCEEDED,
        429
      );
    }

    // Check if product exists and belongs to user
    const existingProduct = await prismaClient.product.findFirst({
      where: {
        id: productId,
        userId: currentUser.user.id,
        deletedAt: null,
      },
    });

    if (!existingProduct) {
      throw new ProductError(
        "Product not found or access denied",
        PRODUCT_ERROR_CODES.PRODUCT_NOT_FOUND,
        404
      );
    }

    // Merge existing data with updates for validation
    const mergedData: ProductData = {
      name: updateData.name ?? existingProduct.name,
      description: updateData.description ?? existingProduct.description ?? undefined,
      price: updateData.price ?? Number(existingProduct.price),
      currency: updateData.currency ?? existingProduct.currency,
      isActive: updateData.isActive ?? existingProduct.isActive,
    };

    // Validate the merged data
    const validation = validateProduct(mergedData);
    if (!validation.isValid) {
      return {
        error: "Validation failed",
        validationErrors: formatValidationErrors(validation.errors),
        status: 400,
        success: false,
      };
    }

    // Sanitize the update data
    const sanitizedData = sanitizeProductData(mergedData);

    // Check for duplicate product name if name is being updated
    if (updateData.name && updateData.name !== existingProduct.name) {
      const isDuplicate = await checkDuplicateProductName(
        currentUser.user.id,
        sanitizedData.name,
        productId,
        prismaClient
      );

      if (isDuplicate) {
        throw new ProductError(
          "A product with this name already exists",
          PRODUCT_ERROR_CODES.DUPLICATE_PRODUCT,
          409,
          "name"
        );
      }
    }

    const product = await prismaClient.product.update({
      where: { id: productId },
      data: {
        name: sanitizedData.name,
        description: sanitizedData.description,
        price: sanitizedData.price,
        currency: sanitizedData.currency,
        isActive: sanitizedData.isActive,
        updatedAt: new Date(),
      },
    });

    return {
      product,
      status: 200,
      success: true,
    };
  } catch (error) {
    if (error instanceof ProductError) {
      return createErrorResponse(error);
    }
    
    // Handle Prisma errors
    if (error && typeof error === 'object' && 'code' in error) {
      return createErrorResponse(mapPrismaError(error));
    }

    console.error("Error updating product:", error);
    return createErrorResponse(
      new ProductError(
        "Failed to update product",
        PRODUCT_ERROR_CODES.UNKNOWN_ERROR,
        500
      )
    );
  }
};

// ✅ Delete a product (soft delete)
export const deleteProduct = async (productId: string) => {
  try {
    const currentUser = await onAuthenticateUser();

    if (!currentUser.user) {
      throw new ProductError(
        "User not authenticated",
        PRODUCT_ERROR_CODES.UNAUTHORIZED,
        401
      );
    }

    // Check rate limit
    const rateLimitCheck = checkRateLimit(currentUser.user.id, 'PRODUCT_DELETE');
    if (!rateLimitCheck.allowed) {
      throw new ProductError(
        "Too many requests. Please try again later.",
        PRODUCT_ERROR_CODES.RATE_LIMIT_EXCEEDED,
        429
      );
    }

    // Check if product exists and belongs to user
    const existingProduct = await prismaClient.product.findFirst({
      where: {
        id: productId,
        userId: currentUser.user.id,
        deletedAt: null,
      },
    });

    if (!existingProduct) {
      throw new ProductError(
        "Product not found or access denied",
        PRODUCT_ERROR_CODES.PRODUCT_NOT_FOUND,
        404
      );
    }

    // Check if product is attached to active webinars
    const isInUse = await checkProductInUse(productId, prismaClient);
    if (isInUse) {
      throw new ProductError(
        "Cannot delete product that is attached to active webinars. Please remove it from all active webinars first.",
        PRODUCT_ERROR_CODES.PRODUCT_IN_USE,
        400
      );
    }

    // Soft delete the product
    await prismaClient.product.update({
      where: { id: productId },
      data: {
        deletedAt: new Date(),
        isActive: false,
      },
    });

    return {
      status: 200,
      success: true,
      message: "Product deleted successfully",
    };
  } catch (error) {
    if (error instanceof ProductError) {
      return createErrorResponse(error);
    }
    
    // Handle Prisma errors
    if (error && typeof error === 'object' && 'code' in error) {
      return createErrorResponse(mapPrismaError(error));
    }

    console.error("Error deleting product:", error);
    return createErrorResponse(
      new ProductError(
        "Failed to delete product",
        PRODUCT_ERROR_CODES.UNKNOWN_ERROR,
        500
      )
    );
  }
};

// ✅ Get all products for the current user
export const getUserProducts = async (): Promise<{
  products?: Product[];
  error?: string;
  code?: string;
  status: number;
  success: boolean;
}> => {
  try {
    const currentUser = await onAuthenticateUser();

    if (!currentUser.user) {
      throw new ProductError(
        "User not authenticated",
        PRODUCT_ERROR_CODES.UNAUTHORIZED,
        401
      );
    }

    const products = await prismaClient.product.findMany({
      where: {
        userId: currentUser.user.id,
        deletedAt: null,
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return {
      products,
      status: 200,
      success: true,
    };
  } catch (error) {
    if (error instanceof ProductError) {
      return createErrorResponse(error);
    }
    
    console.error("Error fetching user products:", error);
    return createErrorResponse(
      new ProductError(
        "Failed to fetch products",
        PRODUCT_ERROR_CODES.DATABASE_ERROR,
        500
      )
    );
  }
};

// ✅ Get a single product by ID
export const getProductById = async (productId: string) => {
  try {
    const currentUser = await onAuthenticateUser();

    if (!currentUser.user) {
      throw new ProductError(
        "User not authenticated",
        PRODUCT_ERROR_CODES.UNAUTHORIZED,
        401
      );
    }

    // Validate productId format
    if (!productId || typeof productId !== 'string') {
      throw new ProductError(
        "Invalid product ID",
        PRODUCT_ERROR_CODES.INVALID_FORMAT,
        400
      );
    }

    const product = await prismaClient.product.findFirst({
      where: {
        id: productId,
        userId: currentUser.user.id,
        deletedAt: null,
      },
    });

    if (!product) {
      throw new ProductError(
        "Product not found or access denied",
        PRODUCT_ERROR_CODES.PRODUCT_NOT_FOUND,
        404
      );
    }

    return {
      product,
      status: 200,
      success: true,
    };
  } catch (error) {
    if (error instanceof ProductError) {
      return createErrorResponse(error);
    }
    
    console.error("Error fetching product:", error);
    return createErrorResponse(
      new ProductError(
        "Failed to fetch product",
        PRODUCT_ERROR_CODES.DATABASE_ERROR,
        500
      )
    );
  }
};

// ✅ Get active products for dropdown/selection
export const getActiveProducts = async () => {
  try {
    const currentUser = await onAuthenticateUser();

    if (!currentUser.user) {
      throw new ProductError(
        "User not authenticated",
        PRODUCT_ERROR_CODES.UNAUTHORIZED,
        401
      );
    }

    const products = await prismaClient.product.findMany({
      where: {
        userId: currentUser.user.id,
        isActive: true,
        deletedAt: null,
      },
      select: {
        id: true,
        name: true,
        price: true,
        currency: true,
        description: true,
      },
      orderBy: {
        name: "asc",
      },
    });

    return {
      products,
      status: 200,
      success: true,
    };
  } catch (error) {
    if (error instanceof ProductError) {
      return createErrorResponse(error);
    }
    
    console.error("Error fetching active products:", error);
    return createErrorResponse(
      new ProductError(
        "Failed to fetch active products",
        PRODUCT_ERROR_CODES.DATABASE_ERROR,
        500
      )
    );
  }
};