/**
 * File upload utilities for handling UPI QR code images
 */

import { writeFile, unlink, mkdir } from 'fs/promises';
import { existsSync } from 'fs';
import path from 'path';

// Upload configuration
export const UPLOAD_CONFIG = {
  UPLOAD_DIR: 'public/uploads/upi-qr',
  MAX_FILE_SIZE: 5 * 1024 * 1024, // 5MB
  ALLOWED_TYPES: ['image/png', 'image/jpg', 'image/jpeg'],
} as const;

/**
 * Ensures the upload directory exists
 */
export const ensureUploadDir = async (): Promise<void> => {
  const uploadPath = path.join(process.cwd(), UPLOAD_CONFIG.UPLOAD_DIR);
  
  if (!existsSync(uploadPath)) {
    await mkdir(uploadPath, { recursive: true });
  }
};

/**
 * Saves uploaded file to the file system
 */
export const saveUploadedFile = async (
  file: File,
  filename: string
): Promise<string> => {
  try {
    await ensureUploadDir();
    
    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);
    
    const filePath = path.join(process.cwd(), UPLOAD_CONFIG.UPLOAD_DIR, filename);
    await writeFile(filePath, buffer);
    
    // Return the public URL path
    return `/uploads/upi-qr/${filename}`;
  } catch (error) {
    console.error('Error saving file:', error);
    throw new Error('Failed to save uploaded file');
  }
};

/**
 * Deletes a file from the file system
 */
export const deleteUploadedFile = async (filename: string): Promise<void> => {
  try {
    const filePath = path.join(process.cwd(), UPLOAD_CONFIG.UPLOAD_DIR, filename);
    
    if (existsSync(filePath)) {
      await unlink(filePath);
    }
  } catch (error) {
    console.error('Error deleting file:', error);
    throw new Error('Failed to delete file');
  }
};

/**
 * Extracts filename from URL path
 */
export const extractFilenameFromUrl = (url: string): string => {
  return path.basename(url);
};

/**
 * Checks if a file exists in the upload directory
 */
export const fileExists = (filename: string): boolean => {
  const filePath = path.join(process.cwd(), UPLOAD_CONFIG.UPLOAD_DIR, filename);
  return existsSync(filePath);
};