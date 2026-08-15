/**
 * Product CRUD operations tests
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
  createProduct,
  updateProduct,
  deleteProduct,
  getUserProducts,
  getProductById,
} from '../product'
import { Decimal } from '@prisma/client/runtime/library'

// Mock dependencies
vi.mock('../auth', () => ({
  onAuthenticateUser: vi.fn(),
}))

vi.mock('@/lib/prismaClient', () => ({
  prismaClient: {
    product: {
      create: vi.fn(),
      update: vi.fn(),
      findMany: vi.fn(),
      findFirst: vi.fn(),
      findUnique: vi.fn(),
    },
    webinar: {
      count: vi.fn(),
    },
  },
}))

vi.mock('@/lib/validations/product', () => ({
  validateProductData: vi.fn(),
}))

vi.mock('@/lib/errors/product', () => ({
  ProductError: class ProductError extends Error {
    constructor(message: string, public code: string, public statusCode: number = 400) {
      super(message)
      this.name = 'ProductError'
    }
  },
  PRODUCT_ERROR_CODES: {
    INVALID_NAME: 'INVALID_NAME',
    INVALID_PRICE: 'INVALID_PRICE',
    DUPLICATE_PRODUCT: 'DUPLICATE_PRODUCT',
    PRODUCT_NOT_FOUND: 'PRODUCT_NOT_FOUND',
    PRODUCT_IN_USE: 'PRODUCT_IN_USE',
    UNAUTHORIZED: 'UNAUTHORIZED',
    DATABASE_ERROR: 'DATABASE_ERROR',
  },
  createErrorResponse: vi.fn(),
  checkDuplicateProductName: vi.fn(),
  checkProductInUse: vi.fn(),
}))

const { onAuthenticateUser } = await import('../auth')
const { prismaClient } = await import('@/lib/prismaClient')
const { validateProductData } = await import('@/lib/validations/product')
const { checkDuplicateProductName, checkProductInUse, createErrorResponse } = await import('@/lib/errors/product')

const mockAuthenticatedUser = {
  status: 200,
  user: {
    id: 'test-user-id',
    email: 'test@example.com',
    name: 'Test User',
    clerkId: 'clerk-test-id',
    profileImage: 'https://example.com/avatar.jpg',
    upiQrCodeUrl: null,
    lastLoginAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: null,
    subscription: false,
  },
}

const mockProduct = {
  id: 'product-id',
  name: 'Test Product',
  description: 'Test Description',
  price: new Decimal('99.99'),
  currency: 'INR',
  userId: 'test-user-id',
  isActive: true,
  createdAt: new Date(),
  updatedAt: new Date(),
  deletedAt: null,
}

describe('createProduct', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(onAuthenticateUser).mockResolvedValue(mockAuthenticatedUser)
    vi.mocked(validateProductData).mockReturnValue({ success: true })
    vi.mocked(checkDuplicateProductName).mockResolvedValue(false)
  })

  it('should successfully create a new product', async () => {
    const productData = {
      name: 'Test Product',
      description: 'Test Description',
      price: 99.99,
      currency: 'INR',
    }

    vi.mocked(prismaClient.product.create).mockResolvedValue(mockProduct)

    const result = await createProduct(productData)

    expect(result.success).toBe(true)
    expect(result.product).toEqual(mockProduct)
    expect(result.status).toBe(201)

    expect(prismaClient.product.create).toHaveBeenCalledWith({
      data: {
        name: productData.name,
        description: productData.description,
        price: productData.price,
        currency: productData.currency,
        userId: 'test-user-id',
        isActive: true,
      },
    })
  })

  it('should reject unauthenticated requests', async () => {
    vi.mocked(onAuthenticateUser).mockResolvedValue({ status: 403 })

    const productData = {
      name: 'Test Product',
      description: 'Test Description',
      price: 99.99,
      currency: 'INR',
    }

    await expect(createProduct(productData)).rejects.toThrow()
    expect(prismaClient.product.create).not.toHaveBeenCalled()
  })

  it('should reject invalid product data', async () => {
    vi.mocked(validateProductData).mockReturnValue({
      success: false,
      errors: { name: 'Name is required' },
    })

    const productData = {
      name: '',
      description: 'Test Description',
      price: 99.99,
      currency: 'INR',
    }

    await expect(createProduct(productData)).rejects.toThrow()
    expect(prismaClient.product.create).not.toHaveBeenCalled()
  })

  it('should reject duplicate product names', async () => {
    vi.mocked(checkDuplicateProductName).mockResolvedValue(true)

    const productData = {
      name: 'Duplicate Product',
      description: 'Test Description',
      price: 99.99,
      currency: 'INR',
    }

    await expect(createProduct(productData)).rejects.toThrow()
    expect(prismaClient.product.create).not.toHaveBeenCalled()
  })

  it('should use default currency when not provided', async () => {
    const productData = {
      name: 'Test Product',
      description: 'Test Description',
      price: 99.99,
    }

    vi.mocked(prismaClient.product.create).mockResolvedValue(mockProduct)

    await createProduct(productData)

    expect(prismaClient.product.create).toHaveBeenCalledWith({
      data: {
        name: productData.name,
        description: productData.description,
        price: productData.price,
        currency: 'INR', // Default currency
        userId: 'test-user-id',
        isActive: true,
      },
    })
  })
})

describe('updateProduct', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(onAuthenticateUser).mockResolvedValue(mockAuthenticatedUser)
    vi.mocked(validateProductData).mockReturnValue({ success: true })
    vi.mocked(checkDuplicateProductName).mockResolvedValue(false)
  })

  it('should successfully update a product', async () => {
    const productId = 'product-id'
    const updateData = {
      name: 'Updated Product',
      description: 'Updated Description',
      price: 149.99,
      currency: 'USD',
    }

    const updatedProduct = { ...mockProduct, ...updateData }
    vi.mocked(prismaClient.product.update).mockResolvedValue(updatedProduct)

    const result = await updateProduct(productId, updateData)

    expect(result.success).toBe(true)
    expect(result.product).toEqual(updatedProduct)
    expect(result.status).toBe(200)

    expect(prismaClient.product.update).toHaveBeenCalledWith({
      where: {
        id: productId,
        userId: 'test-user-id',
        deletedAt: null,
      },
      data: updateData,
    })
  })

  it('should reject update with duplicate name', async () => {
    vi.mocked(checkDuplicateProductName).mockResolvedValue(true)

    const updateData = {
      name: 'Duplicate Name',
      price: 149.99,
    }

    await expect(updateProduct('product-id', updateData)).rejects.toThrow()
    expect(prismaClient.product.update).not.toHaveBeenCalled()
  })

  it('should allow partial updates', async () => {
    const productId = 'product-id'
    const updateData = {
      price: 199.99,
    }

    const updatedProduct = { ...mockProduct, price: new Decimal('199.99') }
    vi.mocked(prismaClient.product.update).mockResolvedValue(updatedProduct)

    const result = await updateProduct(productId, updateData)

    expect(result.success).toBe(true)
    expect(prismaClient.product.update).toHaveBeenCalledWith({
      where: {
        id: productId,
        userId: 'test-user-id',
        deletedAt: null,
      },
      data: updateData,
    })
  })
})

describe('deleteProduct', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(onAuthenticateUser).mockResolvedValue(mockAuthenticatedUser)
    vi.mocked(checkProductInUse).mockResolvedValue(false)
  })

  it('should successfully soft delete a product', async () => {
    const productId = 'product-id'
    const deletedProduct = { ...mockProduct, deletedAt: new Date() }

    vi.mocked(prismaClient.product.update).mockResolvedValue(deletedProduct)

    const result = await deleteProduct(productId)

    expect(result.success).toBe(true)
    expect(result.message).toBe('Product deleted successfully')
    expect(result.status).toBe(200)

    expect(prismaClient.product.update).toHaveBeenCalledWith({
      where: {
        id: productId,
        userId: 'test-user-id',
        deletedAt: null,
      },
      data: {
        deletedAt: expect.any(Date),
        isActive: false,
      },
    })
  })

  it('should reject deletion of product in use', async () => {
    vi.mocked(checkProductInUse).mockResolvedValue(true)

    await expect(deleteProduct('product-id')).rejects.toThrow()
    expect(prismaClient.product.update).not.toHaveBeenCalled()
  })

  it('should reject deletion by unauthorized user', async () => {
    vi.mocked(onAuthenticateUser).mockResolvedValue({ status: 403 })

    await expect(deleteProduct('product-id')).rejects.toThrow()
    expect(prismaClient.product.update).not.toHaveBeenCalled()
  })
})

describe('getUserProducts', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(onAuthenticateUser).mockResolvedValue(mockAuthenticatedUser)
  })

  it('should return user products with default pagination', async () => {
    const mockProducts = [mockProduct, { ...mockProduct, id: 'product-2' }]
    vi.mocked(prismaClient.product.findMany).mockResolvedValue(mockProducts)

    const result = await getUserProducts()

    expect(result.success).toBe(true)
    expect(result.products).toEqual(mockProducts)
    expect(result.status).toBe(200)

    expect(prismaClient.product.findMany).toHaveBeenCalledWith({
      where: {
        userId: 'test-user-id',
        deletedAt: null,
      },
      orderBy: {
        createdAt: 'desc',
      },
      take: 10,
      skip: 0,
    })
  })

  it('should support custom pagination', async () => {
    const options = {
      page: 2,
      limit: 5,
    }

    vi.mocked(prismaClient.product.findMany).mockResolvedValue([])

    await getUserProducts(options)

    expect(prismaClient.product.findMany).toHaveBeenCalledWith({
      where: {
        userId: 'test-user-id',
        deletedAt: null,
      },
      orderBy: {
        createdAt: 'desc',
      },
      take: 5,
      skip: 5, // (page - 1) * limit
    })
  })

  it('should filter by search query', async () => {
    const options = {
      search: 'test product',
    }

    vi.mocked(prismaClient.product.findMany).mockResolvedValue([])

    await getUserProducts(options)

    expect(prismaClient.product.findMany).toHaveBeenCalledWith({
      where: {
        userId: 'test-user-id',
        deletedAt: null,
        OR: [
          {
            name: {
              contains: 'test product',
              mode: 'insensitive',
            },
          },
          {
            description: {
              contains: 'test product',
              mode: 'insensitive',
            },
          },
        ],
      },
      orderBy: {
        createdAt: 'desc',
      },
      take: 10,
      skip: 0,
    })
  })

  it('should filter by active status', async () => {
    const options = {
      activeOnly: true,
    }

    vi.mocked(prismaClient.product.findMany).mockResolvedValue([])

    await getUserProducts(options)

    expect(prismaClient.product.findMany).toHaveBeenCalledWith({
      where: {
        userId: 'test-user-id',
        deletedAt: null,
        isActive: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
      take: 10,
      skip: 0,
    })
  })
})

describe('getProductById', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(onAuthenticateUser).mockResolvedValue(mockAuthenticatedUser)
  })

  it('should return product by ID for authorized user', async () => {
    const productId = 'product-id'
    vi.mocked(prismaClient.product.findFirst).mockResolvedValue(mockProduct)

    const result = await getProductById(productId)

    expect(result.success).toBe(true)
    expect(result.product).toEqual(mockProduct)
    expect(result.status).toBe(200)

    expect(prismaClient.product.findFirst).toHaveBeenCalledWith({
      where: {
        id: productId,
        userId: 'test-user-id',
        deletedAt: null,
      },
    })
  })

  it('should return not found for non-existent product', async () => {
    vi.mocked(prismaClient.product.findFirst).mockResolvedValue(null)

    await expect(getProductById('non-existent')).rejects.toThrow()
  })

  it('should validate product ID format', async () => {
    await expect(getProductById('')).rejects.toThrow()
    await expect(getProductById(null as any)).rejects.toThrow()
  })

  it('should reject unauthorized access', async () => {
    vi.mocked(onAuthenticateUser).mockResolvedValue({ status: 403 })

    await expect(getProductById('product-id')).rejects.toThrow()
  })
})

describe('Product validation edge cases', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(onAuthenticateUser).mockResolvedValue(mockAuthenticatedUser)
  })

  it('should handle database errors gracefully', async () => {
    vi.mocked(validateProductData).mockReturnValue({ success: true })
    vi.mocked(checkDuplicateProductName).mockResolvedValue(false)
    vi.mocked(prismaClient.product.create).mockRejectedValue(new Error('Database error'))
    vi.mocked(createErrorResponse).mockReturnValue({
      success: false,
      error: 'Database operation failed',
      status: 500,
    })

    const productData = {
      name: 'Test Product',
      description: 'Test Description',
      price: 99.99,
    }

    const result = await createProduct(productData)

    expect(result.success).toBe(false)
    expect(result.error).toBe('Database operation failed')
    expect(result.status).toBe(500)
  })

  it('should handle very large prices', async () => {
    const productData = {
      name: 'Expensive Product',
      description: 'Very expensive',
      price: 999999.99,
    }

    vi.mocked(validateProductData).mockReturnValue({ success: true })
    vi.mocked(checkDuplicateProductName).mockResolvedValue(false)
    
    const expensiveProduct = { ...mockProduct, price: new Decimal('999999.99') }
    vi.mocked(prismaClient.product.create).mockResolvedValue(expensiveProduct)

    const result = await createProduct(productData)

    expect(result.success).toBe(true)
    expect(result.product?.price.toString()).toBe('999999.99')
  })

  it('should handle very long descriptions', async () => {
    const longDescription = 'A'.repeat(1000)
    const productData = {
      name: 'Test Product',
      description: longDescription,
      price: 99.99,
    }

    vi.mocked(validateProductData).mockReturnValue({ success: true })
    vi.mocked(checkDuplicateProductName).mockResolvedValue(false)
    
    const productWithLongDesc = { ...mockProduct, description: longDescription }
    vi.mocked(prismaClient.product.create).mockResolvedValue(productWithLongDesc)

    const result = await createProduct(productData)

    expect(result.success).toBe(true)
    expect(result.product?.description).toBe(longDescription)
  })
})