"use server";

import { prismaClient } from "@/lib/prismaClient";
import { onAuthenticateUser } from "./auth";
import { 
  validateUpiQrFile, 
  formatValidationErrors,
  generateQrCodeFilename 
} from "@/lib/validations/upi-qr";
import { 
  UpiQrError, 
  UPI_QR_ERROR_CODES, 
  createErrorResponse, 
  mapPrismaError 
} from "@/lib/errors/upi-qr";
import { 
  saveUploadedFile, 
  deleteUploadedFile, 
  extractFilenameFromUrl 
} from "@/lib/utils/file-upload";
import { checkRateLimit } from "@/lib/utils/rate-limit";

/**
 * Uploads a UPI QR code image for the authenticated user
 */
export const uploadQrCode = async (formData: FormData) => {
  try {
    const currentUser = await onAuthenticateUser();

    if (!currentUser.user) {
      throw new UpiQrError(
        "User not authenticated",
        UPI_QR_ERROR_CODES.UNAUTHORIZED,
        401
      );
    }

    // Check rate limit
    const rateLimitCheck = checkRateLimit(currentUser.user.id, 'UPI_QR_UPLOAD');
    if (!rateLimitCheck.allowed) {
      throw new UpiQrError(
        "Too many requests. Please try again later.",
        UPI_QR_ERROR_CODES.RATE_LIMIT_EXCEEDED,
        429
      );
    }

    const file = formData.get('qrCode') as File;
    
    if (!file) {
      throw new UpiQrError(
        "QR code image is required",
        UPI_QR_ERROR_CODES.REQUIRED_FILE,
        400,
        "file"
      );
    }

    // Validate the uploaded file
    const validation = validateUpiQrFile(file);
    if (!validation.isValid) {
      return {
        error: "Validation failed",
        validationErrors: formatValidationErrors(validation.errors),
        status: 400,
        success: false,
      };
    }

    // Generate unique filename
    const filename = generateQrCodeFilename(currentUser.user.id, file.name);

    // Save the file to the file system
    const fileUrl = await saveUploadedFile(file, filename);

    // Get existing QR code URL to delete old file if it exists
    const existingUser = await prismaClient.user.findUnique({
      where: { id: currentUser.user.id },
      select: { upiQrCodeUrl: true },
    });

    // Update user record with new QR code URL
    const updatedUser = await prismaClient.user.update({
      where: { id: currentUser.user.id },
      data: { upiQrCodeUrl: fileUrl },
      select: { upiQrCodeUrl: true },
    });

    // Delete old file if it exists
    if (existingUser?.upiQrCodeUrl) {
      try {
        const oldFilename = extractFilenameFromUrl(existingUser.upiQrCodeUrl);
        await deleteUploadedFile(oldFilename);
      } catch (error) {
        // Log error but don't fail the operation
        console.warn('Failed to delete old QR code file:', error);
      }
    }

    return {
      qrCodeUrl: updatedUser.upiQrCodeUrl,
      status: 200,
      success: true,
      message: "QR code uploaded successfully",
    };
  } catch (error) {
    if (error instanceof UpiQrError) {
      return createErrorResponse(error);
    }
    
    // Handle Prisma errors
    if (error && typeof error === 'object' && 'code' in error) {
      return createErrorResponse(mapPrismaError(error));
    }

    console.error("Error uploading QR code:", error);
    return createErrorResponse(
      new UpiQrError(
        "Failed to upload QR code",
        UPI_QR_ERROR_CODES.UPLOAD_FAILED,
        500
      )
    );
  }
};

/**
 * Gets the current UPI QR code URL for the authenticated user
 */
export const getQrCodeUrl = async () => {
  try {
    const currentUser = await onAuthenticateUser();

    if (!currentUser.user) {
      throw new UpiQrError(
        "User not authenticated",
        UPI_QR_ERROR_CODES.UNAUTHORIZED,
        401
      );
    }

    const user = await prismaClient.user.findUnique({
      where: { id: currentUser.user.id },
      select: { upiQrCodeUrl: true },
    });

    if (!user) {
      throw new UpiQrError(
        "User not found",
        UPI_QR_ERROR_CODES.DATABASE_ERROR,
        404
      );
    }

    return {
      qrCodeUrl: user.upiQrCodeUrl,
      status: 200,
      success: true,
    };
  } catch (error) {
    if (error instanceof UpiQrError) {
      return createErrorResponse(error);
    }
    
    // Handle Prisma errors
    if (error && typeof error === 'object' && 'code' in error) {
      return createErrorResponse(mapPrismaError(error));
    }

    console.error("Error fetching QR code URL:", error);
    return createErrorResponse(
      new UpiQrError(
        "Failed to fetch QR code URL",
        UPI_QR_ERROR_CODES.DATABASE_ERROR,
        500
      )
    );
  }
};

/**
 * Deletes the current UPI QR code for the authenticated user
 */
export const deleteQrCode = async () => {
  try {
    const currentUser = await onAuthenticateUser();

    if (!currentUser.user) {
      throw new UpiQrError(
        "User not authenticated",
        UPI_QR_ERROR_CODES.UNAUTHORIZED,
        401
      );
    }

    // Check rate limit
    const rateLimitCheck = checkRateLimit(currentUser.user.id, 'UPI_QR_DELETE');
    if (!rateLimitCheck.allowed) {
      throw new UpiQrError(
        "Too many requests. Please try again later.",
        UPI_QR_ERROR_CODES.RATE_LIMIT_EXCEEDED,
        429
      );
    }

    // Get current QR code URL
    const user = await prismaClient.user.findUnique({
      where: { id: currentUser.user.id },
      select: { upiQrCodeUrl: true },
    });

    if (!user?.upiQrCodeUrl) {
      throw new UpiQrError(
        "No QR code found to delete",
        UPI_QR_ERROR_CODES.FILE_NOT_FOUND,
        404
      );
    }

    // Update user record to remove QR code URL
    await prismaClient.user.update({
      where: { id: currentUser.user.id },
      data: { upiQrCodeUrl: null },
    });

    // Delete the file from file system
    try {
      const filename = extractFilenameFromUrl(user.upiQrCodeUrl);
      await deleteUploadedFile(filename);
    } catch (error) {
      // Log error but don't fail the operation
      console.warn('Failed to delete QR code file from filesystem:', error);
    }

    return {
      status: 200,
      success: true,
      message: "QR code deleted successfully",
    };
  } catch (error) {
    if (error instanceof UpiQrError) {
      return createErrorResponse(error);
    }
    
    // Handle Prisma errors
    if (error && typeof error === 'object' && 'code' in error) {
      return createErrorResponse(mapPrismaError(error));
    }

    console.error("Error deleting QR code:", error);
    return createErrorResponse(
      new UpiQrError(
        "Failed to delete QR code",
        UPI_QR_ERROR_CODES.DELETE_FAILED,
        500
      )
    );
  }
};