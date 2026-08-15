/**
 * Rate limiting tests
 */

import { describe, it, expect, beforeEach, vi } from 'vitest'
import { checkRateLimit, cleanupRateLimitStore, RATE_LIMIT_CONFIGS, __testOnly__ } from '../rate-limit'

describe('Rate Limiting', () => {
  beforeEach(() => {
    // Clear the rate limit store before each test
    __testOnly__.clearStore()
  })

  describe('checkRateLimit', () => {
    it('should allow first request', () => {
      const result = checkRateLimit('user-1', 'PRODUCT_CREATE')
      
      expect(result.allowed).toBe(true)
      expect(result.resetTime).toBeUndefined()
    })

    it('should allow requests within limit', () => {
      const userId = 'user-1'
      const operation = 'PRODUCT_CREATE'
      const maxRequests = RATE_LIMIT_CONFIGS[operation].maxRequests

      // Make requests up to the limit
      for (let i = 0; i < maxRequests; i++) {
        const result = checkRateLimit(userId, operation)
        expect(result.allowed).toBe(true)
      }
    })

    it('should block requests exceeding limit', () => {
      const userId = 'user-1'
      const operation = 'PRODUCT_CREATE'
      const maxRequests = RATE_LIMIT_CONFIGS[operation].maxRequests

      // Make requests up to the limit
      for (let i = 0; i < maxRequests; i++) {
        checkRateLimit(userId, operation)
      }

      // Next request should be blocked
      const result = checkRateLimit(userId, operation)
      expect(result.allowed).toBe(false)
      expect(result.resetTime).toBeDefined()
    })

    it('should reset after window expires', () => {
      const userId = 'user-1'
      const operation = 'PRODUCT_CREATE'
      const maxRequests = RATE_LIMIT_CONFIGS[operation].maxRequests

      // Mock Date.now to control time
      const originalNow = Date.now
      let currentTime = 1000000

      vi.spyOn(Date, 'now').mockImplementation(() => currentTime)

      // Make requests up to the limit
      for (let i = 0; i < maxRequests; i++) {
        checkRateLimit(userId, operation)
      }

      // Next request should be blocked
      let result = checkRateLimit(userId, operation)
      expect(result.allowed).toBe(false)

      // Advance time beyond the window
      currentTime += RATE_LIMIT_CONFIGS[operation].windowMs + 1000

      // Should be allowed again
      result = checkRateLimit(userId, operation)
      expect(result.allowed).toBe(true)

      // Restore original Date.now
      Date.now = originalNow
    })

    it('should handle different users independently', () => {
      const operation = 'PRODUCT_CREATE'
      const maxRequests = RATE_LIMIT_CONFIGS[operation].maxRequests

      // User 1 reaches limit
      for (let i = 0; i < maxRequests; i++) {
        checkRateLimit('user-1', operation)
      }
      
      let result = checkRateLimit('user-1', operation)
      expect(result.allowed).toBe(false)

      // User 2 should still be allowed
      result = checkRateLimit('user-2', operation)
      expect(result.allowed).toBe(true)
    })

    it('should handle different operations independently', () => {
      const userId = 'user-1'
      const createLimit = RATE_LIMIT_CONFIGS.PRODUCT_CREATE.maxRequests
      const updateLimit = RATE_LIMIT_CONFIGS.PRODUCT_UPDATE.maxRequests

      // Reach create limit
      for (let i = 0; i < createLimit; i++) {
        checkRateLimit(userId, 'PRODUCT_CREATE')
      }

      let result = checkRateLimit(userId, 'PRODUCT_CREATE')
      expect(result.allowed).toBe(false)

      // Update should still be allowed
      result = checkRateLimit(userId, 'PRODUCT_UPDATE')
      expect(result.allowed).toBe(true)
    })
  })

  describe('cleanupRateLimitStore', () => {
    it('should remove expired entries', () => {
      const userId = 'user-1'
      const operation = 'PRODUCT_CREATE'

      // Mock Date.now to control time
      const originalNow = Date.now
      let currentTime = 1000000

      vi.spyOn(Date, 'now').mockImplementation(() => currentTime)

      // Make a request
      checkRateLimit(userId, operation)

      // Advance time beyond the window
      currentTime += RATE_LIMIT_CONFIGS[operation].windowMs + 1000

      // Cleanup should remove expired entries
      cleanupRateLimitStore()

      // Should be treated as first request again
      const result = checkRateLimit(userId, operation)
      expect(result.allowed).toBe(true)

      // Restore original Date.now
      Date.now = originalNow
    })
  })
})