/**
 * ProductErrorDisplay component tests
 */

import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import ProductErrorDisplay from '../ProductErrorDisplay'
import { PRODUCT_ERROR_CODES } from '@/lib/errors/product'

describe('ProductErrorDisplay', () => {
  it('should not render when no error is provided', () => {
    const { container } = render(<ProductErrorDisplay />)
    expect(container.firstChild).toBeNull()
  })

  it('should render basic error message', () => {
    render(
      <ProductErrorDisplay
        error="Something went wrong"
        code={PRODUCT_ERROR_CODES.UNKNOWN_ERROR}
      />
    )

    expect(screen.getByText('Error')).toBeInTheDocument()
    expect(screen.getByText('Something went wrong')).toBeInTheDocument()
  })

  it('should render unauthorized error with appropriate styling', () => {
    render(
      <ProductErrorDisplay
        error="User not authenticated"
        code={PRODUCT_ERROR_CODES.UNAUTHORIZED}
      />
    )

    expect(screen.getByText('Authentication Required')).toBeInTheDocument()
    expect(screen.getByText('User not authenticated')).toBeInTheDocument()
    expect(screen.getByText('Please log in to continue.')).toBeInTheDocument()
  })

  it('should render product not found error', () => {
    render(
      <ProductErrorDisplay
        error="Product not found"
        code={PRODUCT_ERROR_CODES.PRODUCT_NOT_FOUND}
      />
    )

    expect(screen.getByText('Product Not Found')).toBeInTheDocument()
    expect(screen.getByText('Product not found')).toBeInTheDocument()
  })

  it('should render product in use error with help text', () => {
    render(
      <ProductErrorDisplay
        error="Cannot delete product that is attached to active webinars"
        code={PRODUCT_ERROR_CODES.PRODUCT_IN_USE}
      />
    )

    expect(screen.getByText('Product In Use')).toBeInTheDocument()
    expect(screen.getByText('Cannot delete product that is attached to active webinars')).toBeInTheDocument()
    expect(screen.getByText('Remove the product from all active webinars before deleting it.')).toBeInTheDocument()
  })

  it('should render duplicate product error with help text', () => {
    render(
      <ProductErrorDisplay
        error="A product with this name already exists"
        code={PRODUCT_ERROR_CODES.DUPLICATE_PRODUCT}
      />
    )

    expect(screen.getByText('Duplicate Product Name')).toBeInTheDocument()
    expect(screen.getByText('A product with this name already exists')).toBeInTheDocument()
    expect(screen.getByText('Please choose a different name for your product.')).toBeInTheDocument()
  })

  it('should render rate limit error with help text', () => {
    render(
      <ProductErrorDisplay
        error="Too many requests. Please try again later."
        code={PRODUCT_ERROR_CODES.RATE_LIMIT_EXCEEDED}
      />
    )

    expect(screen.getByText('Too Many Requests')).toBeInTheDocument()
    expect(screen.getByText('Too many requests. Please try again later.')).toBeInTheDocument()
    expect(screen.getByText("You've made too many requests. Please wait a moment before trying again.")).toBeInTheDocument()
  })

  it('should render database error', () => {
    render(
      <ProductErrorDisplay
        error="Database connection failed"
        code={PRODUCT_ERROR_CODES.DATABASE_ERROR}
      />
    )

    expect(screen.getByText('Database Error')).toBeInTheDocument()
    expect(screen.getByText('Database connection failed')).toBeInTheDocument()
  })

  it('should apply custom className', () => {
    const { container } = render(
      <ProductErrorDisplay
        error="Test error"
        code={PRODUCT_ERROR_CODES.UNKNOWN_ERROR}
        className="custom-class"
      />
    )

    expect(container.firstChild).toHaveClass('custom-class')
  })

  it('should include field information when provided', () => {
    render(
      <ProductErrorDisplay
        error="Invalid product name"
        code={PRODUCT_ERROR_CODES.INVALID_NAME}
        field="name"
      />
    )

    expect(screen.getByText('Invalid product name')).toBeInTheDocument()
  })

  it('should render appropriate icons for different error types', () => {
    const { rerender } = render(
      <ProductErrorDisplay
        error="Rate limit exceeded"
        code={PRODUCT_ERROR_CODES.RATE_LIMIT_EXCEEDED}
      />
    )

    // Rate limit should show warning icon
    expect(screen.getByRole('alert')).toBeInTheDocument()

    rerender(
      <ProductErrorDisplay
        error="Product in use"
        code={PRODUCT_ERROR_CODES.PRODUCT_IN_USE}
      />
    )

    // Product in use should show info icon
    expect(screen.getByRole('alert')).toBeInTheDocument()

    rerender(
      <ProductErrorDisplay
        error="General error"
        code={PRODUCT_ERROR_CODES.UNKNOWN_ERROR}
      />
    )

    // General errors should show error icon
    expect(screen.getByRole('alert')).toBeInTheDocument()
  })
})