/**
 * Product error handling tests
 */

import { describe, it, expect, vi } from 'vitest'
import {
  ProductError,
  PRODUCT_ERROR_CODES,
  createErrorResponse,
  mapPrismaError,
  checkProductInUse,
  checkDuplicateProductName,
} from '../product'

describe('ProductError', () => {
  it('should create error with correct properties', () => {
    const error = new ProductError(
      'Test error message',
      PRODUCT_ERROR_CODES.INVALID_NAME,
      400,
      'name'
    )

    expect(error.message).toBe('Test error message')
    expect(error.code).toBe(PRODUCT_ERROR_CODES.INVALID_NAME)
    expect(error.statusCode).toBe(400)
    expect(error.field).toBe('name')
    expect(error.name).toBe('ProductError')
  })

  it('should use default status code when not provided', () => {
    const error = new ProductError(
      'Test error',
      PRODUCT_ERROR_CODES.INVALID_NAME
    )

    expect(error.statusCode).toBe(400)
  })
})

describe('createErrorResponse', () => {
  it('should create response for ProductError', () => {
    const error = new ProductError(
      'Test error',
      PRODUCT_ERROR_CODES.INVALID_NAME,
      400,
      'name'
    )

    const response = createErrorResponse(error)

    expect(response).toEqual({
      error: 'Test error',
      code: PRODUCT_ERROR_CODES.INVALID_NAME,
      field: 'name',
      status: 400,
      success: false,
    })
  })

  it('should create response for unknown error', () => {
    const error = new Error('Unknown error')
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    const response = createErrorResponse(error)

    expect(response).toEqual({
      error: 'An unexpected error occurred',
      code: PRODUCT_ERROR_CODES.UNKNOWN_ERROR,
      status: 500,
      success: false,
    })

    expect(consoleSpy).toHaveBeenCalledWith('Unknown product error:', error)
    consoleSpy.mockRestore()
  })
})

describe('mapPrismaError', () => {
  it('should map unique constraint violation', () => {
    const prismaError = { code: 'P2002' }
    const error = mapPrismaError(prismaError)

    expect(error).toBeInstanceOf(ProductError)
    expect(error.code).toBe(PRODUCT_ERROR_CODES.DUPLICATE_PRODUCT)
    expect(error.statusCode).toBe(409)
    expect(error.message).toBe('A product with this name already exists')
  })

  it('should map record not found', () => {
    const prismaError = { code: 'P2025' }
    const error = mapPrismaError(prismaError)

    expect(error).toBeInstanceOf(ProductError)
    expect(error.code).toBe(PRODUCT_ERROR_CODES.PRODUCT_NOT_FOUND)
    expect(error.statusCode).toBe(404)
    expect(error.message).toBe('Product not found')
  })

  it('should map unknown database error', () => {
    const prismaError = { code: 'P9999' }
    const error = mapPrismaError(prismaError)

    expect(error).toBeInstanceOf(ProductError)
    expect(error.code).toBe(PRODUCT_ERROR_CODES.DATABASE_ERROR)
    expect(error.statusCode).toBe(500)
    expect(error.message).toBe('Database operation failed')
  })
})

describe('checkProductInUse', () => {
  it('should return true when product is in use', async () => {
    const mockPrismaClient = {
      webinar: {
        count: vi.fn().mockResolvedValue(2),
      },
    }

    const result = await checkProductInUse('product-id', mockPrismaClient)

    expect(result).toBe(true)
    expect(mockPrismaClient.webinar.count).toHaveBeenCalledWith({
      where: {
        productId: 'product-id',
        deletedAt: null,
        webinarStatus: {
          in: ["SCHEDULED", "WAITING_ROOM", "LIVE"],
        },
      },
    })
  })

  it('should return false when product is not in use', async () => {
    const mockPrismaClient = {
      webinar: {
        count: vi.fn().mockResolvedValue(0),
      },
    }

    const result = await checkProductInUse('product-id', mockPrismaClient)

    expect(result).toBe(false)
  })

  it('should throw ProductError on database error', async () => {
    const mockPrismaClient = {
      webinar: {
        count: vi.fn().mockRejectedValue(new Error('Database error')),
      },
    }

    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    await expect(checkProductInUse('product-id', mockPrismaClient))
      .rejects.toThrow(ProductError)

    consoleSpy.mockRestore()
  })
})

describe('checkDuplicateProductName', () => {
  it('should return true when duplicate exists', async () => {
    const mockPrismaClient = {
      product: {
        findFirst: vi.fn().mockResolvedValue({ id: 'existing-product' }),
      },
    }

    const result = await checkDuplicateProductName(
      'user-id',
      'Test Product',
      undefined,
      mockPrismaClient
    )

    expect(result).toBe(true)
  })

  it('should return false when no duplicate exists', async () => {
    const mockPrismaClient = {
      product: {
        findFirst: vi.fn().mockResolvedValue(null),
      },
    }

    const result = await checkDuplicateProductName(
      'user-id',
      'Test Product',
      undefined,
      mockPrismaClient
    )

    expect(result).toBe(false)
  })

  it('should exclude current product when updating', async () => {
    const mockPrismaClient = {
      product: {
        findFirst: vi.fn().mockResolvedValue(null),
      },
    }

    await checkDuplicateProductName(
      'user-id',
      'Test Product',
      'current-product-id',
      mockPrismaClient
    )

    expect(mockPrismaClient.product.findFirst).toHaveBeenCalledWith({
      where: {
        userId: 'user-id',
        name: {
          equals: 'Test Product',
          mode: 'insensitive',
        },
        deletedAt: null,
        id: { not: 'current-product-id' },
      },
    })
  })

  it('should throw ProductError on database error', async () => {
    const mockPrismaClient = {
      product: {
        findFirst: vi.fn().mockRejectedValue(new Error('Database error')),
      },
    }

    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    await expect(checkDuplicateProductName(
      'user-id',
      'Test Product',
      undefined,
      mockPrismaClient
    )).rejects.toThrow(ProductError)

    consoleSpy.mockRestore()
  })
})