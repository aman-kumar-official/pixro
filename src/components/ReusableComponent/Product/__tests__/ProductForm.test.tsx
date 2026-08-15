/**
 * ProductForm component tests
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ProductForm from '../ProductForm'
import { createProduct, updateProduct } from '@/action/product'
import { toast } from 'sonner'

// Mock the server actions
vi.mock('@/action/product', () => ({
  createProduct: vi.fn(),
  updateProduct: vi.fn(),
}))

// Mock toast
vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}))

const mockProduct = {
  id: 'product-1',
  name: 'Test Product',
  description: 'Test Description',
  price: 99.99,
  currency: 'INR',
  isActive: true,
  userId: 'user-1',
  createdAt: new Date(),
  updatedAt: new Date(),
  deletedAt: null,
}

describe('ProductForm', () => {
  const mockOnSuccess = vi.fn()
  const mockOnCancel = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('Create Mode', () => {
    it('should render create form with empty fields', () => {
      render(
        <ProductForm
          onSuccess={mockOnSuccess}
          onCancel={mockOnCancel}
        />
      )

      expect(screen.getByLabelText(/product name/i)).toHaveValue('')
      expect(screen.getByLabelText(/description/i)).toHaveValue('')
      expect(screen.getByLabelText(/price/i)).toHaveValue(0)
      expect(screen.getByText('Create Product')).toBeInTheDocument()
    })

    it('should validate required fields', async () => {
      const user = userEvent.setup()
      
      render(
        <ProductForm
          onSuccess={mockOnSuccess}
          onCancel={mockOnCancel}
        />
      )

      const submitButton = screen.getByText('Create Product')
      await user.click(submitButton)

      await waitFor(() => {
        expect(screen.getByText(/product name is required/i)).toBeInTheDocument()
      })
    })

    it('should show real-time validation on blur', async () => {
      const user = userEvent.setup()
      
      render(
        <ProductForm
          onSuccess={mockOnSuccess}
          onCancel={mockOnCancel}
        />
      )

      const nameInput = screen.getByLabelText(/product name/i)
      await user.click(nameInput)
      await user.tab() // Blur the field

      await waitFor(() => {
        expect(screen.getByText(/product name is required/i)).toBeInTheDocument()
      })
    })

    it('should clear validation errors when user types', async () => {
      const user = userEvent.setup()
      
      render(
        <ProductForm
          onSuccess={mockOnSuccess}
          onCancel={mockOnCancel}
        />
      )

      const nameInput = screen.getByLabelText(/product name/i)
      
      // Trigger validation error
      await user.click(nameInput)
      await user.tab()
      
      await waitFor(() => {
        expect(screen.getByText(/product name is required/i)).toBeInTheDocument()
      })

      // Type to clear error
      await user.type(nameInput, 'Test Product')
      
      await waitFor(() => {
        expect(screen.queryByText(/product name is required/i)).not.toBeInTheDocument()
      })
    })

    it('should validate price constraints', async () => {
      const user = userEvent.setup()
      
      render(
        <ProductForm
          onSuccess={mockOnSuccess}
          onCancel={mockOnCancel}
        />
      )

      const priceInput = screen.getByLabelText(/price/i)
      
      // Test negative price
      await user.clear(priceInput)
      await user.type(priceInput, '-10')
      await user.tab()

      await waitFor(() => {
        expect(screen.getByText(/price must be at least/i)).toBeInTheDocument()
      })
    })

    it('should submit form with valid data', async () => {
      const user = userEvent.setup()
      
      vi.mocked(createProduct).mockResolvedValue({
        success: true,
        product: mockProduct,
        status: 201,
      })

      render(
        <ProductForm
          onSuccess={mockOnSuccess}
          onCancel={mockOnCancel}
        />
      )

      // Fill form
      await user.type(screen.getByLabelText(/product name/i), 'Test Product')
      await user.type(screen.getByLabelText(/description/i), 'Test Description')
      await user.clear(screen.getByLabelText(/price/i))
      await user.type(screen.getByLabelText(/price/i), '99.99')

      // Submit
      await user.click(screen.getByText('Create Product'))

      await waitFor(() => {
        expect(createProduct).toHaveBeenCalledWith({
          name: 'Test Product',
          description: 'Test Description',
          price: 99.99,
          currency: 'INR',
          isActive: true,
        })
        expect(toast.success).toHaveBeenCalledWith('Product created successfully')
        expect(mockOnSuccess).toHaveBeenCalled()
      })
    })

    it('should handle server validation errors', async () => {
      const user = userEvent.setup()
      
      vi.mocked(createProduct).mockResolvedValue({
        success: false,
        error: 'Validation failed',
        validationErrors: {
          name: 'Product name already exists',
        },
        status: 400,
      })

      render(
        <ProductForm
          onSuccess={mockOnSuccess}
          onCancel={mockOnCancel}
        />
      )

      // Fill and submit form
      await user.type(screen.getByLabelText(/product name/i), 'Duplicate Product')
      await user.clear(screen.getByLabelText(/price/i))
      await user.type(screen.getByLabelText(/price/i), '99.99')
      await user.click(screen.getByText('Create Product'))

      await waitFor(() => {
        expect(screen.getByText('Product name already exists')).toBeInTheDocument()
        expect(toast.error).toHaveBeenCalledWith('Please fix the validation errors')
      })
    })

    it('should handle server errors', async () => {
      const user = userEvent.setup()
      
      vi.mocked(createProduct).mockResolvedValue({
        success: false,
        error: 'Database connection failed',
        code: 'DATABASE_ERROR',
        status: 500,
      })

      render(
        <ProductForm
          onSuccess={mockOnSuccess}
          onCancel={mockOnCancel}
        />
      )

      // Fill and submit form
      await user.type(screen.getByLabelText(/product name/i), 'Test Product')
      await user.clear(screen.getByLabelText(/price/i))
      await user.type(screen.getByLabelText(/price/i), '99.99')
      await user.click(screen.getByText('Create Product'))

      await waitFor(() => {
        expect(screen.getByText('Database connection failed')).toBeInTheDocument()
        expect(toast.error).toHaveBeenCalledWith('Database connection failed')
      })
    })
  })

  describe('Edit Mode', () => {
    it('should render edit form with product data', () => {
      render(
        <ProductForm
          product={mockProduct}
          onSuccess={mockOnSuccess}
          onCancel={mockOnCancel}
        />
      )

      expect(screen.getByDisplayValue('Test Product')).toBeInTheDocument()
      expect(screen.getByDisplayValue('Test Description')).toBeInTheDocument()
      expect(screen.getByDisplayValue('99.99')).toBeInTheDocument()
      expect(screen.getByText('Update Product')).toBeInTheDocument()
    })

    it('should submit update with valid data', async () => {
      const user = userEvent.setup()
      
      vi.mocked(updateProduct).mockResolvedValue({
        success: true,
        product: { ...mockProduct, name: 'Updated Product' },
        status: 200,
      })

      render(
        <ProductForm
          product={mockProduct}
          onSuccess={mockOnSuccess}
          onCancel={mockOnCancel}
        />
      )

      // Update name
      const nameInput = screen.getByDisplayValue('Test Product')
      await user.clear(nameInput)
      await user.type(nameInput, 'Updated Product')

      // Submit
      await user.click(screen.getByText('Update Product'))

      await waitFor(() => {
        expect(updateProduct).toHaveBeenCalledWith(mockProduct.id, {
          name: 'Updated Product',
          description: 'Test Description',
          price: 99.99,
          currency: 'INR',
          isActive: true,
        })
        expect(toast.success).toHaveBeenCalledWith('Product updated successfully')
        expect(mockOnSuccess).toHaveBeenCalled()
      })
    })
  })

  describe('Form Controls', () => {
    it('should call onCancel when cancel button is clicked', async () => {
      const user = userEvent.setup()
      
      render(
        <ProductForm
          onSuccess={mockOnSuccess}
          onCancel={mockOnCancel}
        />
      )

      await user.click(screen.getByText('Cancel'))
      expect(mockOnCancel).toHaveBeenCalled()
    })

    it('should disable submit button while submitting', async () => {
      const user = userEvent.setup()
      
      // Mock a slow response
      vi.mocked(createProduct).mockImplementation(() => 
        new Promise(resolve => setTimeout(() => resolve({
          success: true,
          product: mockProduct,
          status: 201,
        }), 100))
      )

      render(
        <ProductForm
          onSuccess={mockOnSuccess}
          onCancel={mockOnCancel}
        />
      )

      // Fill form
      await user.type(screen.getByLabelText(/product name/i), 'Test Product')
      await user.clear(screen.getByLabelText(/price/i))
      await user.type(screen.getByLabelText(/price/i), '99.99')

      // Submit
      const submitButton = screen.getByText('Create Product')
      await user.click(submitButton)

      // Should show loading state
      expect(screen.getByText('Creating...')).toBeInTheDocument()
      expect(submitButton).toBeDisabled()
    })

    it('should show character count for text fields', () => {
      render(
        <ProductForm
          onSuccess={mockOnSuccess}
          onCancel={mockOnCancel}
        />
      )

      expect(screen.getByText('0/100')).toBeInTheDocument() // Name field
      expect(screen.getByText('0/500')).toBeInTheDocument() // Description field
    })
  })
})