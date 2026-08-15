/**
 * Coupon system server actions tests
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
  validateCouponCode,
  validateCouponForUser,
  applyCouponCode,
  checkCouponUsage,
  recordCouponUsage,
  getCouponStats,
} from '../coupon'
import { Decimal } from '@prisma/client/runtime/library'

// Mock dependencies
vi.mock('@/lib/prismaClient', () => ({
  prismaClient: {
    webinar: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
    },
    paymentVerification: {
      findFirst: vi.fn(),
      count: vi.fn(),
    },
  },
}))

const { prismaClient } = await import('@/lib/prismaClient')

describe('validateCouponCode', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should validate active coupon code with discount calculation', async () => {
    const webinarId = 'webinar-id'
    const couponCode = 'SAVE10'
    const originalPrice = 100

    const mockWebinar = {
      id: webinarId,
      couponCode: 'SAVE10',
      couponEnabled: true,
      couponExpiry: new Date(Date.now() + 24 * 60 * 60 * 1000), // Tomorrow
      presenterId: 'presenter-id',
    }

    vi.mocked(prismaClient.webinar.findUnique).mockResolvedValue(mockWebinar as any)

    const result = await validateCouponCode(webinarId, couponCode, originalPrice)

    expect(result.valid).toBe(true)
    expect(result.discount).toEqual({
      type: 'PERCENTAGE',
      value: 10,
      amount: 10, // 10% of 100
    })
    expect(result.finalPrice).toBe(90)
  })

  it('should reject invalid coupon code', async () => {
    const webinarId = 'webinar-id'
    const couponCode = 'INVALID'
    const originalPrice = 100

    const mockWebinar = {
      id: webinarId,
      couponCode: 'SAVE10',
      couponEnabled: true,
      couponExpiry: new Date(Date.now() + 24 * 60 * 60 * 1000),
      presenterId: 'presenter-id',
    }

    vi.mocked(prismaClient.webinar.findUnique).mockResolvedValue(mockWebinar as any)

    const result = await validateCouponCode(webinarId, couponCode, originalPrice)

    expect(result.valid).toBe(false)
    expect(result.error).toBe('Invalid coupon code')
  })

  it('should reject expired coupon code', async () => {
    const webinarId = 'webinar-id'
    const couponCode = 'SAVE10'
    const originalPrice = 100

    const mockWebinar = {
      id: webinarId,
      couponCode: 'SAVE10',
      couponEnabled: true,
      couponExpiry: new Date(Date.now() - 24 * 60 * 60 * 1000), // Yesterday
      presenterId: 'presenter-id',
    }

    vi.mocked(prismaClient.webinar.findUnique).mockResolvedValue(mockWebinar as any)

    const result = await validateCouponCode(webinarId, couponCode, originalPrice)

    expect(result.valid).toBe(false)
    expect(result.error).toBe('This coupon code has expired')
  })

  it('should reject when coupons are disabled', async () => {
    const webinarId = 'webinar-id'
    const couponCode = 'SAVE10'
    const originalPrice = 100

    const mockWebinar = {
      id: webinarId,
      couponCode: 'SAVE10',
      couponEnabled: false,
      couponExpiry: new Date(Date.now() + 24 * 60 * 60 * 1000),
      presenterId: 'presenter-id',
    }

    vi.mocked(prismaClient.webinar.findUnique).mockResolvedValue(mockWebinar as any)

    const result = await validateCouponCode(webinarId, couponCode, originalPrice)

    expect(result.valid).toBe(false)
    expect(result.error).toBe('Coupons are not enabled for this webinar')
  })

  it('should be case-insensitive', async () => {
    const webinarId = 'webinar-id'
    const couponCode = 'save10' // lowercase
    const originalPrice = 100

    const mockWebinar = {
      id: webinarId,
      couponCode: 'SAVE10', // uppercase
      couponEnabled: true,
      couponExpiry: new Date(Date.now() + 24 * 60 * 60 * 1000),
      presenterId: 'presenter-id',
    }

    vi.mocked(prismaClient.webinar.findUnique).mockResolvedValue(mockWebinar as any)

    const result = await validateCouponCode(webinarId, couponCode, originalPrice)

    expect(result.valid).toBe(true)
    expect(result.finalPrice).toBe(90)
  })

  it('should handle empty coupon code', async () => {
    const result = await validateCouponCode('webinar-id', '', 100)

    expect(result.valid).toBe(false)
    expect(result.error).toBe('Coupon code is required')
  })

  it('should handle webinar not found', async () => {
    vi.mocked(prismaClient.webinar.findUnique).mockResolvedValue(null)

    const result = await validateCouponCode('invalid-webinar', 'SAVE10', 100)

    expect(result.valid).toBe(false)
    expect(result.error).toBe('Webinar not found')
  })
})

describe('applyCouponCode', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should apply valid coupon and return calculation details', async () => {
    const webinarId = 'webinar-id'
    const couponCode = 'SAVE10'
    const originalPrice = 100

    const mockWebinar = {
      id: webinarId,
      couponCode: 'SAVE10',
      couponEnabled: true,
      couponExpiry: new Date(Date.now() + 24 * 60 * 60 * 1000),
      presenterId: 'presenter-id',
    }

    vi.mocked(prismaClient.webinar.findUnique).mockResolvedValue(mockWebinar as any)

    const result = await applyCouponCode(webinarId, couponCode, originalPrice)

    expect(result).toEqual({
      originalPrice: 100,
      finalPrice: 90,
      discountAmount: 10,
      appliedCouponCode: 'SAVE10',
    })
  })

  it('should return null for invalid coupon', async () => {
    vi.mocked(prismaClient.webinar.findUnique).mockResolvedValue(null)

    const result = await applyCouponCode('webinar-id', 'INVALID', 100)

    expect(result).toBe(null)
  })
})

describe('checkCouponUsage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should return false when coupon has not been used', async () => {
    vi.mocked(prismaClient.paymentVerification.findFirst).mockResolvedValue(null)

    const result = await checkCouponUsage('attendee-id', 'webinar-id', 'SAVE10')

    expect(result).toBe(false)
  })

  it('should handle database errors gracefully', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(prismaClient.paymentVerification.findFirst).mockRejectedValue(new Error('DB Error'))

    const result = await checkCouponUsage('attendee-id', 'webinar-id', 'SAVE10')

    expect(result).toBe(true) // Conservative approach on error
    expect(consoleSpy).toHaveBeenCalledWith('Error checking coupon usage:', expect.any(Error))
    
    consoleSpy.mockRestore()
  })
})

describe('validateCouponForUser', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should validate coupon for user with usage check', async () => {
    const mockWebinar = {
      id: 'webinar-id',
      couponCode: 'SAVE10',
      couponEnabled: true,
      couponExpiry: new Date(Date.now() + 24 * 60 * 60 * 1000),
      presenterId: 'presenter-id',
    }

    vi.mocked(prismaClient.webinar.findUnique).mockResolvedValue(mockWebinar as any)
    vi.mocked(prismaClient.paymentVerification.findFirst).mockResolvedValue(null)

    const result = await validateCouponForUser(
      'attendee-id',
      'webinar-id',
      'SAVE10',
      100
    )

    expect(result.valid).toBe(true)
    expect(result.finalPrice).toBe(90)
  })

  it('should reject if user has already used coupon', async () => {
    const mockWebinar = {
      id: 'webinar-id',
      couponCode: 'SAVE10',
      couponEnabled: true,
      couponExpiry: new Date(Date.now() + 24 * 60 * 60 * 1000),
      presenterId: 'presenter-id',
    }

    const mockPayment = {
      id: 'payment-id',
      attendeeId: 'attendee-id',
    }

    vi.mocked(prismaClient.webinar.findUnique).mockResolvedValue(mockWebinar as any)
    vi.mocked(prismaClient.paymentVerification.findFirst).mockResolvedValue(mockPayment as any)

    const result = await validateCouponForUser(
      'attendee-id',
      'webinar-id',
      'SAVE10',
      100
    )

    expect(result.valid).toBe(false)
    expect(result.error).toBe('You have already used this coupon code')
  })
})

describe('recordCouponUsage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should log coupon usage recording', async () => {
    const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {})

    await recordCouponUsage('webinar-id', 'SAVE10')

    expect(consoleSpy).toHaveBeenCalledWith(
      'Coupon usage recorded for webinar webinar-id, code: SAVE10'
    )

    consoleSpy.mockRestore()
  })

  it('should handle errors gracefully', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    
    // Force an error by making console.log throw
    vi.spyOn(console, 'log').mockImplementation(() => {
      throw new Error('Test error')
    })

    await recordCouponUsage('webinar-id', 'SAVE10')

    expect(consoleSpy).toHaveBeenCalledWith('Error recording coupon usage:', expect.any(Error))

    consoleSpy.mockRestore()
  })
})

describe('getCouponStats', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should return coupon statistics for presenter', async () => {
    const mockWebinar = {
      couponCode: 'SAVE10',
      couponEnabled: true,
      couponExpiry: new Date('2023-12-31T23:59:59Z'),
    }

    vi.mocked(prismaClient.webinar.findFirst).mockResolvedValue(mockWebinar as any)

    const result = await getCouponStats('webinar-id', 'presenter-id')

    expect(result).toEqual({
      code: 'SAVE10',
      enabled: true,
      expiry: new Date('2023-12-31T23:59:59Z'),
      maxUses: 0,
      currentUses: 0,
      discountType: 'PERCENTAGE',
      discountValue: 10,
    })
  })

  it('should return null when webinar not found', async () => {
    vi.mocked(prismaClient.webinar.findFirst).mockResolvedValue(null)

    const result = await getCouponStats('webinar-id', 'presenter-id')

    expect(result).toBe(null)
  })

  it('should handle database errors', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(prismaClient.webinar.findFirst).mockRejectedValue(new Error('DB Error'))

    const result = await getCouponStats('webinar-id', 'presenter-id')

    expect(result).toBe(null)
    expect(consoleSpy).toHaveBeenCalledWith('Error getting coupon stats:', expect.any(Error))

    consoleSpy.mockRestore()
  })
})

describe('Discount calculations', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should calculate percentage discount correctly', async () => {
    const mockWebinar = {
      id: 'webinar-id',
      couponCode: 'SAVE10',
      couponEnabled: true,
      couponExpiry: new Date(Date.now() + 24 * 60 * 60 * 1000),
      presenterId: 'presenter-id',
    }

    vi.mocked(prismaClient.webinar.findUnique).mockResolvedValue(mockWebinar as any)

    // Test different price points
    const testCases = [
      { originalPrice: 100, expectedDiscount: 10, expectedFinal: 90 },
      { originalPrice: 250, expectedDiscount: 25, expectedFinal: 225 },
      { originalPrice: 99.99, expectedDiscount: 10, expectedFinal: 89.99 },
    ]

    for (const testCase of testCases) {
      const result = await validateCouponCode('webinar-id', 'SAVE10', testCase.originalPrice)
      
      expect(result.valid).toBe(true)
      expect(result.discount?.amount).toBe(testCase.expectedDiscount)
      expect(result.finalPrice).toBe(testCase.expectedFinal)
    }
  })

  it('should round calculations to 2 decimal places', async () => {
    const mockWebinar = {
      id: 'webinar-id',
      couponCode: 'SAVE10',
      couponEnabled: true,
      couponExpiry: new Date(Date.now() + 24 * 60 * 60 * 1000),
      presenterId: 'presenter-id',
    }

    vi.mocked(prismaClient.webinar.findUnique).mockResolvedValue(mockWebinar as any)

    const result = await validateCouponCode('webinar-id', 'SAVE10', 33.33)

    expect(result.valid).toBe(true)
    expect(result.discount?.amount).toBe(3.33) // Rounded
    expect(result.finalPrice).toBe(30) // Rounded
  })
})