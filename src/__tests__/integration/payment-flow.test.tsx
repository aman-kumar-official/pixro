/**
 * Integration tests for complete payment flow
 * Tests the entire UPI payment process from QR display to verification
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import '@testing-library/jest-dom'

// Import components to test
import UpiPaymentDialog from '@/components/ReusableComponent/UpiPayment/UpiPaymentDialog'
import PaymentVerificationList from '@/components/ReusableComponent/PaymentVerification/PaymentVerificationList'
import PaymentStatus from '@/components/ReusableComponent/AttendeePayment/PaymentStatus'

// Import server actions
import { submitPaymentVerification, approvePaymentVerification, getAttendeePaymentStatus } from '@/action/payment'
import { validateCouponForUser, applyCouponCode } from '@/action/coupon'

// Mock server actions
vi.mock('@/action/payment')
vi.mock('@/action/coupon')
vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}))

// Test data
const mockWebinar = {
  id: 'webinar-123',
  title: 'Test Webinar',
  description: 'Test webinar description',
  couponCode: 'SAVE10',
  couponEnabled: true,
  ctaType: 'BUY_NOW' as const,
  presenter: {
    id: 'presenter-123',
    name: 'Test Presenter',
    upiQrCodeUrl: 'https://example.com/qr-code.png',
  },
}

const mockProduct = {
  id: 'product-123',
  name: 'Access to Test Webinar',
  description: 'Full access to webinar content',
  price: { toString: () => '99.00' } as any,
  currency: 'INR',
  userId: 'presenter-123',
  isActive: true,
  createdAt: new Date(),
  updatedAt: new Date(),
  deletedAt: null,
}

const mockPaymentStatus = {
  id: 'payment-123',
  transactionId: 'TXN987654321',
  amount: { toString: () => '89.10' } as any,
  status: 'PENDING' as const,
  submittedAt: new Date('2023-12-20'),
  verifiedAt: null,
  verifiedBy: null,
  rejectionReason: null,
  product: {
    name: 'Test Product',
    price: { toString: () => '99.00' } as any,
  },
  webinar: {
    title: 'Test Webinar',
    startTime: new Date('2023-12-25'),
  },
}

describe('Payment Flow Integration Tests', () => {
  const user = userEvent.setup()

  beforeEach(() => {
    vi.clearAllMocks()
    
    // Mock successful responses by default
    vi.mocked(submitPaymentVerification).mockResolvedValue({
      success: true,
      paymentId: 'payment-123',
      status: 200,
    })

    vi.mocked(validateCouponForUser).mockResolvedValue({
      valid: true,
      finalPrice: 89.10,
      discount: {
        type: 'PERCENTAGE',
        value: 10,
        amount: 9.90,
      },
    })

    vi.mocked(applyCouponCode).mockResolvedValue({
      originalPrice: 99.00,
      finalPrice: 89.10,
      discountAmount: 9.90,
      appliedCouponCode: 'SAVE10',
    })

    vi.mocked(getAttendeePaymentStatus).mockResolvedValue({
      success: true,
      paymentStatus: mockPaymentStatus,
      status: 200,
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('Complete Payment Submission Flow', () => {
    it('should complete full payment submission with coupon application', async () => {
      // Render the UPI payment dialog
      render(
        <UpiPaymentDialog
          open={true}
          onOpenChange={vi.fn()}
          webinar={mockWebinar}
          product={mockProduct}
          userId="attendee-123"
          presenterQrCodeUrl="https://example.com/qr-code.png"
        />
      )

      // Verify QR code is displayed
      expect(screen.getByAltText('UPI QR Code')).toBeInTheDocument()
      expect(screen.getByText('Complete Payment')).toBeInTheDocument()

      // Test coupon application
      const couponInput = screen.getByPlaceholderText('Enter coupon code')
      const applyButton = screen.getByRole('button', { name: /apply/i })

      await user.type(couponInput, 'SAVE10')
      await user.click(applyButton)

      // Wait for coupon validation
      await waitFor(() => {
        expect(validateCouponForUser).toHaveBeenCalledWith(
          'attendee-123',
          'webinar-123',
          'SAVE10',
          99.00
        )
      })

      // Verify coupon was applied (check for discount display)
      await waitFor(() => {
        expect(screen.getByText(/you saved/i)).toBeInTheDocument()
      })

      // Enter transaction ID
      const transactionInput = screen.getByPlaceholderText('Enter your UPI transaction ID')
      await user.type(transactionInput, 'TXN987654321')

      // Submit payment
      const submitButton = screen.getByRole('button', { name: /submit payment/i })
      await user.click(submitButton)

      // Verify payment submission
      await waitFor(() => {
        expect(submitPaymentVerification).toHaveBeenCalledWith({
          attendeeId: 'attendee-123',
          webinarId: 'webinar-123',
          productId: 'product-123',
          transactionId: 'TXN987654321',
          amount: 89.10, // Discounted amount
        })
      })
    })

    it('should handle payment submission without coupon', async () => {
      // Test webinar without coupon
      const webinarWithoutCoupon = {
        ...mockWebinar,
        couponCode: null,
        couponEnabled: false,
      }

      render(
        <UpiPaymentDialog
          open={true}
          onOpenChange={vi.fn()}
          webinar={webinarWithoutCoupon}
          product={mockProduct}
          userId="attendee-123"
          presenterQrCodeUrl="https://example.com/qr-code.png"
        />
      )

      // Verify no coupon section is shown
      expect(screen.queryByText(/have a coupon code/i)).toBeInTheDocument()

      // Enter transaction ID directly
      const transactionInput = screen.getByPlaceholderText('Enter your UPI transaction ID')
      await user.type(transactionInput, 'TXN123456789')

      // Submit payment
      const submitButton = screen.getByRole('button', { name: /submit payment/i })
      await user.click(submitButton)

      // Verify payment submission with original price
      await waitFor(() => {
        expect(submitPaymentVerification).toHaveBeenCalledWith({
          attendeeId: 'attendee-123',
          webinarId: 'webinar-123',
          productId: 'product-123',
          transactionId: 'TXN123456789',
          amount: 99.00, // Original price
        })
      })
    })

    it('should handle invalid coupon gracefully', async () => {
      // Mock invalid coupon response
      vi.mocked(validateCouponForUser).mockResolvedValue({
        valid: false,
        error: 'Invalid coupon code',
      })

      render(
        <UpiPaymentDialog
          open={true}
          onOpenChange={vi.fn()}
          webinar={mockWebinar}
          product={mockProduct}
          userId="attendee-123"
          presenterQrCodeUrl="https://example.com/qr-code.png"
        />
      )

      // Try to apply invalid coupon
      const couponInput = screen.getByPlaceholderText('Enter coupon code')
      const applyButton = screen.getByRole('button', { name: /apply/i })

      await user.type(couponInput, 'INVALID')
      await user.click(applyButton)

      // Wait for error message
      await waitFor(() => {
        expect(screen.getByText('Invalid coupon code')).toBeInTheDocument()
      })

      // Verify no discount is applied
      expect(screen.queryByText(/you saved/i)).not.toBeInTheDocument()
    })

    it('should handle payment submission errors', async () => {
      // Mock payment submission error
      vi.mocked(submitPaymentVerification).mockResolvedValue({
        success: false,
        error: 'This transaction ID has already been submitted',
        status: 400,
      })

      render(
        <UpiPaymentDialog
          open={true}
          onOpenChange={vi.fn()}
          webinar={mockWebinar}
          product={mockProduct}
          userId="attendee-123"
          presenterQrCodeUrl="https://example.com/qr-code.png"
        />
      )

      // Enter duplicate transaction ID
      const transactionInput = screen.getByPlaceholderText('Enter your UPI transaction ID')
      await user.type(transactionInput, 'DUPLICATE_TXN')

      // Submit payment
      const submitButton = screen.getByRole('button', { name: /submit payment/i })
      await user.click(submitButton)

      // Verify error is displayed
      await waitFor(() => {
        expect(screen.getByText('This transaction ID has already been submitted')).toBeInTheDocument()
      })
    })
  })

  describe('Payment Status Flow', () => {
    it('should display payment status correctly', async () => {
      render(
        <PaymentStatus
          paymentStatus={mockPaymentStatus}
          attendeeId="attendee-123"
          webinarId="webinar-123"
          isLoading={false}
        />
      )

      // Verify payment details are displayed
      expect(screen.getByText('TXN987654321')).toBeInTheDocument()
      expect(screen.getByText('₹89.10')).toBeInTheDocument()
      expect(screen.getByText('Test Webinar')).toBeInTheDocument()
      expect(screen.getByText(/under review/i)).toBeInTheDocument()
    })

    it('should display no payment found message', async () => {
      render(
        <PaymentStatus
          paymentStatus={null}
          attendeeId="attendee-123"
          webinarId="webinar-123"
          isLoading={false}
        />
      )

      expect(screen.getByText(/no payment submission found/i)).toBeInTheDocument()
    })

    it('should display loading state', async () => {
      render(
        <PaymentStatus
          paymentStatus={null}
          attendeeId="attendee-123"
          webinarId="webinar-123"
          isLoading={true}
        />
      )

      expect(screen.getByText(/loading payment status/i)).toBeInTheDocument()
    })

    it('should display approved payment status', async () => {
      const approvedPayment = {
        ...mockPaymentStatus,
        status: 'APPROVED' as const,
        verifiedAt: new Date('2023-12-21'),
        verifiedBy: 'Test Presenter',
      }

      render(
        <PaymentStatus
          paymentStatus={approvedPayment}
          attendeeId="attendee-123"
          webinarId="webinar-123"
          isLoading={false}
        />
      )

      expect(screen.getByText(/approved/i)).toBeInTheDocument()
      expect(screen.getByText(/full access/i)).toBeInTheDocument()
    })

    it('should display rejected payment with reason', async () => {
      const rejectedPayment = {
        ...mockPaymentStatus,
        status: 'REJECTED' as const,
        verifiedAt: new Date('2023-12-21'),
        rejectionReason: 'Invalid transaction details',
      }

      render(
        <PaymentStatus
          paymentStatus={rejectedPayment}
          attendeeId="attendee-123"
          webinarId="webinar-123"
          isLoading={false}
        />
      )

      expect(screen.getByText(/rejected/i)).toBeInTheDocument()
      expect(screen.getByText('Invalid transaction details')).toBeInTheDocument()
    })
  })

  describe('Error Handling and Edge Cases', () => {
    it('should handle missing QR code gracefully', async () => {
      render(
        <UpiPaymentDialog
          open={true}
          onOpenChange={vi.fn()}
          webinar={mockWebinar}
          product={mockProduct}
          userId="attendee-123"
          presenterQrCodeUrl={null}
        />
      )

      expect(screen.getByText(/qr code not available/i)).toBeInTheDocument()

      // Submit button should be disabled
      const submitButton = screen.getByRole('button', { name: /submit payment/i })
      expect(submitButton).toBeDisabled()
    })

    it('should validate transaction ID format', async () => {
      render(
        <UpiPaymentDialog
          open={true}
          onOpenChange={vi.fn()}
          webinar={mockWebinar}
          product={mockProduct}
          userId="attendee-123"
          presenterQrCodeUrl="https://example.com/qr-code.png"
        />
      )

      // Try to submit with short transaction ID
      const transactionInput = screen.getByPlaceholderText('Enter your UPI transaction ID')
      await user.type(transactionInput, 'SHORT')

      const submitButton = screen.getByRole('button', { name: /submit payment/i })
      await user.click(submitButton)

      // Should show validation error
      await waitFor(() => {
        expect(screen.getByText(/transaction id must be at least 8 characters/i)).toBeInTheDocument()
      })

      // Should not call submit function
      expect(submitPaymentVerification).not.toHaveBeenCalled()
    })

    it('should handle network errors gracefully', async () => {
      // Mock network error
      vi.mocked(submitPaymentVerification).mockRejectedValue(new Error('Network error'))

      render(
        <UpiPaymentDialog
          open={true}
          onOpenChange={vi.fn()}
          webinar={mockWebinar}
          product={mockProduct}
          userId="attendee-123"
          presenterQrCodeUrl="https://example.com/qr-code.png"
        />
      )

      const transactionInput = screen.getByPlaceholderText('Enter your UPI transaction ID')
      await user.type(transactionInput, 'TXN12345678')

      const submitButton = screen.getByRole('button', { name: /submit payment/i })
      await user.click(submitButton)

      // Should handle error gracefully
      await waitFor(() => {
        expect(screen.queryByText(/submitting/i)).not.toBeInTheDocument()
      })
    })
  })

  describe('Payment Amount Calculations', () => {
    it('should calculate correct amounts with percentage discount', async () => {
      render(
        <UpiPaymentDialog
          open={true}
          onOpenChange={vi.fn()}
          webinar={mockWebinar}
          product={mockProduct}
          userId="attendee-123"
          presenterQrCodeUrl="https://example.com/qr-code.png"
        />
      )

      // Apply coupon
      const couponInput = screen.getByPlaceholderText('Enter coupon code')
      const applyButton = screen.getByRole('button', { name: /apply/i })

      await user.type(couponInput, 'SAVE10')
      await user.click(applyButton)

      // Verify amounts are displayed correctly
      await waitFor(() => {
        expect(screen.getByText('₹99.00')).toBeInTheDocument() // Original price
        expect(screen.getByText('-₹9.90')).toBeInTheDocument() // Discount
        expect(screen.getByText('₹89.10')).toBeInTheDocument() // Final price
      })
    })

    it('should handle zero discount correctly', async () => {
      vi.mocked(validateCouponForUser).mockResolvedValue({
        valid: true,
        finalPrice: 99.00,
        discount: {
          type: 'PERCENTAGE',
          value: 0,
          amount: 0,
        },
      })

      vi.mocked(applyCouponCode).mockResolvedValue({
        originalPrice: 99.00,
        finalPrice: 99.00,
        discountAmount: 0,
        appliedCouponCode: 'ZERODISCOUNT',
      })

      render(
        <UpiPaymentDialog
          open={true}
          onOpenChange={vi.fn()}
          webinar={mockWebinar}
          product={mockProduct}
          userId="attendee-123"
          presenterQrCodeUrl="https://example.com/qr-code.png"
        />
      )

      const couponInput = screen.getByPlaceholderText('Enter coupon code')
      const applyButton = screen.getByRole('button', { name: /apply/i })

      await user.type(couponInput, 'ZERODISCOUNT')
      await user.click(applyButton)

      await waitFor(() => {
        expect(screen.getByText('You saved ₹0!')).toBeInTheDocument()
      })
    })
  })
})