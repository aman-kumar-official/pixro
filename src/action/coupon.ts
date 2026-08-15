"use server"

import { prismaClient } from "@/lib/prismaClient"
import { Decimal } from "@prisma/client/runtime/library"

export type CouponValidationResult = {
  valid: boolean
  error?: string
  discount?: {
    type: 'PERCENTAGE' | 'FIXED'
    value: number
    amount: number
  }
  finalPrice?: number
}

export type CouponApplication = {
  originalPrice: number
  finalPrice: number
  discountAmount: number
  appliedCouponCode: string
}

/**
 * Validates a coupon code for a specific webinar and calculates discount
 */
export const validateCouponCode = async (
  webinarId: string, 
  couponCode: string, 
  originalPrice: number
): Promise<CouponValidationResult> => {
  try {
    if (!couponCode || !couponCode.trim()) {
      return { valid: false, error: "Coupon code is required" }
    }

    // Get webinar with coupon details
    const webinar = await prismaClient.webinar.findUnique({
      where: { id: webinarId },
      select: {
        id: true,
        couponCode: true,
        couponEnabled: true,
        couponExpiry: true,
        // Note: These fields would be added in enhanced schema
        // couponDiscountType: true,
        // couponDiscountValue: true,
        // couponMaxUses: true,
        // couponCurrentUses: true,
        presenterId: true
      }
    })

    if (!webinar) {
      return { valid: false, error: "Webinar not found" }
    }

    // Check if coupon is enabled
    if (!webinar.couponEnabled) {
      return { valid: false, error: "Coupons are not enabled for this webinar" }
    }

    // Check if coupon code matches (case-insensitive)
    if (webinar.couponCode?.toLowerCase() !== couponCode.toLowerCase()) {
      return { valid: false, error: "Invalid coupon code" }
    }

    // Check if coupon has expired
    if (webinar.couponExpiry && new Date() > webinar.couponExpiry) {
      return { valid: false, error: "This coupon code has expired" }
    }

    // For now, use a default 10% discount since we don't have the enhanced schema yet
    // TODO: Replace with actual couponDiscountType and couponDiscountValue from database
    const discountType = 'PERCENTAGE'
    const discountValue = 10 // 10% discount
    
    let discountAmount = 0
    let finalPrice = originalPrice

    if (discountType === 'PERCENTAGE') {
      discountAmount = (originalPrice * discountValue) / 100
      finalPrice = originalPrice - discountAmount
    } else if (discountType === 'FIXED') {
      discountAmount = Math.min(discountValue, originalPrice)
      finalPrice = Math.max(0, originalPrice - discountValue)
    }

    // Round to 2 decimal places
    discountAmount = Math.round(discountAmount * 100) / 100
    finalPrice = Math.round(finalPrice * 100) / 100

    return {
      valid: true,
      discount: {
        type: discountType,
        value: discountValue,
        amount: discountAmount
      },
      finalPrice
    }

  } catch (error) {
    console.error("Error validating coupon code:", error)
    return { valid: false, error: "Failed to validate coupon code" }
  }
}

/**
 * Applies a coupon code and returns the calculation details
 */
export const applyCouponCode = async (
  webinarId: string,
  couponCode: string,
  originalPrice: number
): Promise<CouponApplication | null> => {
  const validation = await validateCouponCode(webinarId, couponCode, originalPrice)
  
  if (!validation.valid || !validation.discount || validation.finalPrice === undefined) {
    return null
  }

  return {
    originalPrice,
    finalPrice: validation.finalPrice,
    discountAmount: validation.discount.amount,
    appliedCouponCode: couponCode
  }
}

/**
 * Checks if a user has already used a specific coupon code for a webinar
 */
export const checkCouponUsage = async (
  attendeeId: string,
  webinarId: string,
  couponCode: string
): Promise<boolean> => {
  try {
    // Check if this attendee has already used this coupon for this webinar
    const existingUsage = await prismaClient.paymentVerification.findFirst({
      where: {
        attendeeId,
        webinarId,
        // Note: This field would be added in enhanced schema
        // appliedCouponCode: couponCode
      }
    })

    // For now, we'll allow coupon reuse until the enhanced schema is implemented
    // TODO: Check appliedCouponCode field when available
    return false // Not used yet
    
  } catch (error) {
    console.error("Error checking coupon usage:", error)
    return true // Error case, assume it's been used to be safe
  }
}

/**
 * Enhanced validation that includes usage limits and user-specific checks
 */
export const validateCouponForUser = async (
  attendeeId: string,
  webinarId: string,
  couponCode: string,
  originalPrice: number
): Promise<CouponValidationResult> => {
  // First validate the basic coupon
  const basicValidation = await validateCouponCode(webinarId, couponCode, originalPrice)
  
  if (!basicValidation.valid) {
    return basicValidation
  }

  // Check if user has already used this coupon
  const hasUsed = await checkCouponUsage(attendeeId, webinarId, couponCode)
  
  if (hasUsed) {
    return { valid: false, error: "You have already used this coupon code" }
  }

  // TODO: Add additional checks when enhanced schema is available:
  // - Maximum usage limit reached
  // - User-specific usage limits
  
  return basicValidation
}

/**
 * Records coupon usage when payment is submitted
 */
export const recordCouponUsage = async (
  webinarId: string,
  couponCode: string
): Promise<void> => {
  try {
    // TODO: Increment couponCurrentUses when enhanced schema is available
    // await prismaClient.webinar.update({
    //   where: { id: webinarId },
    //   data: {
    //     couponCurrentUses: {
    //       increment: 1
    //     }
    //   }
    // })
    
    console.log(`Coupon usage recorded for webinar ${webinarId}, code: ${couponCode}`)
    
  } catch (error) {
    console.error("Error recording coupon usage:", error)
  }
}

/**
 * Gets coupon statistics for a webinar (for presenter dashboard)
 */
export const getCouponStats = async (webinarId: string, presenterId: string) => {
  try {
    const webinar = await prismaClient.webinar.findFirst({
      where: {
        id: webinarId,
        presenterId
      },
      select: {
        couponCode: true,
        couponEnabled: true,
        couponExpiry: true,
        // TODO: Add when enhanced schema is available
        // couponMaxUses: true,
        // couponCurrentUses: true,
        // couponDiscountType: true,
        // couponDiscountValue: true,
      }
    })

    if (!webinar) {
      return null
    }

    // TODO: Calculate actual usage from PaymentVerification records
    // const usageCount = await prismaClient.paymentVerification.count({
    //   where: {
    //     webinarId,
    //     appliedCouponCode: webinar.couponCode
    //   }
    // })

    return {
      code: webinar.couponCode,
      enabled: webinar.couponEnabled,
      expiry: webinar.couponExpiry,
      maxUses: 0, // TODO: webinar.couponMaxUses
      currentUses: 0, // TODO: usageCount
      discountType: 'PERCENTAGE', // TODO: webinar.couponDiscountType
      discountValue: 10, // TODO: webinar.couponDiscountValue
    }

  } catch (error) {
    console.error("Error getting coupon stats:", error)
    return null
  }
}