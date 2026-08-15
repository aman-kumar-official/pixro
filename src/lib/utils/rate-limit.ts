/**
 * Rate limiting utilities for product operations
 */

interface RateLimitEntry {
  count: number;
  resetTime: number;
}

// In-memory store for rate limiting (in production, use Redis or similar)
const rateLimitStore = new Map<string, RateLimitEntry>();

// Export for testing purposes
export const __testOnly__ = {
  rateLimitStore,
  clearStore: () => rateLimitStore.clear(),
};

export interface RateLimitConfig {
  maxRequests: number;
  windowMs: number;
}

export const RATE_LIMIT_CONFIGS = {
  PRODUCT_CREATE: { maxRequests: 10, windowMs: 60 * 1000 }, // 10 requests per minute
  PRODUCT_UPDATE: { maxRequests: 20, windowMs: 60 * 1000 }, // 20 requests per minute
  PRODUCT_DELETE: { maxRequests: 5, windowMs: 60 * 1000 },  // 5 requests per minute
  UPI_QR_UPLOAD: { maxRequests: 5, windowMs: 60 * 1000 },   // 5 uploads per minute
  UPI_QR_DELETE: { maxRequests: 3, windowMs: 60 * 1000 },   // 3 deletes per minute
  PAYMENT_SUBMISSION: { maxRequests: 3, windowMs: 60 * 1000 }, // 3 payment submissions per minute
} as const;

/**
 * Checks if a user has exceeded the rate limit for a specific operation
 */
export const checkRateLimit = (
  userId: string,
  operation: keyof typeof RATE_LIMIT_CONFIGS
): { allowed: boolean; resetTime?: number } => {
  const config = RATE_LIMIT_CONFIGS[operation];
  const key = `${userId}:${operation}`;
  const now = Date.now();
  
  const entry = rateLimitStore.get(key);
  
  if (!entry || now > entry.resetTime) {
    // First request or window has expired
    rateLimitStore.set(key, {
      count: 1,
      resetTime: now + config.windowMs,
    });
    return { allowed: true };
  }
  
  // Increment count
  entry.count++;
  rateLimitStore.set(key, entry);
  
  if (entry.count > config.maxRequests) {
    return { allowed: false, resetTime: entry.resetTime };
  }
  
  return { allowed: true };
};

/**
 * Cleans up expired rate limit entries
 */
export const cleanupRateLimitStore = () => {
  const now = Date.now();
  
  for (const [key, entry] of rateLimitStore.entries()) {
    if (now > entry.resetTime) {
      rateLimitStore.delete(key);
    }
  }
};

// Clean up expired entries every 5 minutes
if (typeof window === 'undefined') {
  setInterval(cleanupRateLimitStore, 5 * 60 * 1000);
}