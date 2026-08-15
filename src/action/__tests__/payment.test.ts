/**
 * Payment verification server actions tests
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import {
  submitPaymentVerification,
  getPaymentStatus,
  getPendingPaymentVerifications,
  approvePaymentVerification,
  rejectPaymentVerification,
  getAttendeePaymentStatus,
  notifyAttendeePaymentStatus,
} from '../payment'
import { PaymentStatusEnum } from '../../../prisma/generated/client'
import { Decimal } from '@prisma/client/runtime/library'

// Mock dependencies
vi.mock('../auth', () => ({
  onAuthenticateUser: vi.fn(),
}))

vi.mock('@/lib/prismaClient', () => ({
  prismaClient: {
    paymentVerification: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    webinar: {
      findUnique: vi.fn(),
    },
    attendee: {
      findUnique: vi.fn(),
    },
    attendance: {
      upsert: vi.fn(),
    },
  },
}))

vi.mock('@/lib/utils/rate-limit', () => ({
  checkRateLimit: vi.fn(),
}))

vi.mock('resend', () => ({
  Resend: vi.fn().mockImplementation(() => ({
    emails: {
      send: vi.fn(),
    },
  })),
}))

vi.mock('@/lib/PaymentApprovedEmailTemplate', () => ({
  default: vi.fn(),
}))

vi.mock('@/lib/PaymentRejectedEmailTemplate', () => ({
  default: vi.fn(),
}))

vi.mock('date-fns', () => ({
  format: vi.fn().mockReturnValue('Dec 25, 2023 at 10:00 AM'),
}))

const { onAuthenticateUser } = await import('../auth')
const { prismaClient } = await import('@/lib/prismaClient')
const { checkRateLimit } = await import('@/lib/utils/rate-limit')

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

const mockWebinar = {
  id: 'webinar-id',
  title: 'Test Webinar',
  description: 'Test Description',
  startTime: new Date('2023-12-25T10:00:00Z'),
  endTime: null,
  duration: 60,
  webinarStatus: 'SCHEDULED' as const,
  presenterId: 'presenter-id',
  tags: [],
  ctaLabel: 'Buy Now',
  ctaType: 'BUY_NOW' as const,
  ctaUrl: null,
  couponCode: null,
  couponEnabled: false,
  couponExpiry: null,
  lockChat: false,
  productId: 'product-id',
  aiAgentId: null,
  recordingUrl: null,
  thumbnail: null,
  createdAt: new Date(),
  updatedAt: new Date(),
  deletedAt: null,
  attendeeId: null,
  product: {
    id: 'product-id',
    name: 'Test Product',
    price: new Decimal('99.00'),
    description: 'Test Product Description',
    currency: 'INR',
    userId: 'presenter-id',
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: null,
  },
}

const mockAttendee = {
  id: 'attendee-id',
  name: 'Test Attendee',
  email: 'attendee@example.com',
  callStatus: 'PENDING' as const,
  createdAt: new Date(),
  updatedAt: new Date(),
}

describe('submitPaymentVerification', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(onAuthenticateUser).mockResolvedValue(mockAuthenticatedUser)
    vi.mocked(checkRateLimit).mockReturnValue({ allowed: true })
  })

  it('should successfully submit payment verification', async () => {
    const paymentData = {
      attendeeId: 'attendee-id',
      webinarId: 'webinar-id',
      productId: 'product-id',
      transactionId: 'TXN123456789',
      amount: 99.00,
    }

    vi.mocked(prismaClient.paymentVerification.findUnique).mockResolvedValue(null)
    vi.mocked(prismaClient.webinar.findUnique).mockResolvedValue(mockWebinar)
    vi.mocked(prismaClient.attendee.findUnique).mockResolvedValue(mockAttendee)
    vi.mocked(prismaClient.paymentVerification.create).mockResolvedValue({
      id: 'payment-id',
      ...paymentData,
      amount: new Decimal(paymentData.amount),
      status: PaymentStatusEnum.PENDING,
      createdAt: new Date(),
      updatedAt: new Date(),
      verifiedBy: null,
      verifiedAt: null,
      rejectionReason: null,
    })
    vi.mocked(prismaClient.attendance.upsert).mockResolvedValue({} as any)

    const result = await submitPaymentVerification(paymentData)

    expect(result.success).toBe(true)
    expect(result.paymentId).toBe('payment-id')
    expect(result.status).toBe(200)
    expect(prismaClient.paymentVerification.create).toHaveBeenCalledWith({
      data: {
        attendeeId: paymentData.attendeeId,
        webinarId: paymentData.webinarId,
        productId: paymentData.productId,
        transactionId: paymentData.transactionId,
        amount: 99.00,
        status: PaymentStatusEnum.PENDING,
      },
    })
  })

  it('should reject duplicate transaction ID', async () => {
    const paymentData = {
      attendeeId: 'attendee-id',
      webinarId: 'webinar-id',
      productId: 'product-id',
      transactionId: 'TXN123456789',
      amount: 99.00,
    }

    vi.mocked(prismaClient.paymentVerification.findUnique).mockResolvedValue({
      id: 'existing-payment',
    } as any)

    const result = await submitPaymentVerification(paymentData)

    expect(result.success).toBe(false)
    expect(result.error).toBe('This transaction ID has already been submitted')
    expect(result.status).toBe(400)
  })

  it('should reject invalid transaction ID format', async () => {
    const paymentData = {
      attendeeId: 'attendee-id',
      webinarId: 'webinar-id',
      productId: 'product-id',
      transactionId: 'SHORT',
      amount: 99.00,
    }

    const result = await submitPaymentVerification(paymentData)

    expect(result.success).toBe(false)
    expect(result.error).toBe('Invalid transaction ID format')
    expect(result.status).toBe(400)
  })

  it('should handle rate limiting', async () => {
    vi.mocked(checkRateLimit).mockReturnValue({ allowed: false })

    const paymentData = {
      attendeeId: 'attendee-id',
      webinarId: 'webinar-id',
      productId: 'product-id',
      transactionId: 'TXN123456789',
      amount: 99.00,
    }

    const result = await submitPaymentVerification(paymentData)

    expect(result.success).toBe(false)
    expect(result.error).toBe('Too many payment submissions. Please try again later.')
    expect(result.status).toBe(429)
  })

  it('should validate amount matches product price', async () => {
    const paymentData = {
      attendeeId: 'attendee-id',
      webinarId: 'webinar-id',
      productId: 'product-id',
      transactionId: 'TXN123456789',
      amount: 50.00, // Wrong amount
    }

    vi.mocked(prismaClient.paymentVerification.findUnique).mockResolvedValue(null)
    vi.mocked(prismaClient.webinar.findUnique).mockResolvedValue(mockWebinar)

    const result = await submitPaymentVerification(paymentData)

    expect(result.success).toBe(false)
    expect(result.error).toBe('Amount mismatch')
    expect(result.status).toBe(400)
  })
})

describe('approvePaymentVerification', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(onAuthenticateUser).mockResolvedValue(mockAuthenticatedUser)
  })

  it('should successfully approve payment', async () => {
    const paymentId = 'payment-id'
    const mockPayment = {
      id: paymentId,
      attendeeId: 'attendee-id',
      webinarId: 'webinar-id',
      status: PaymentStatusEnum.PENDING,
      webinar: {
        presenterId: 'test-user-id',
        title: 'Test Webinar',
        startTime: new Date(),
      },
      attendee: {
        name: 'Test Attendee',
        email: 'attendee@example.com',
      },
    }

    vi.mocked(prismaClient.paymentVerification.findUnique).mockResolvedValue(mockPayment as any)
    vi.mocked(prismaClient.paymentVerification.update).mockResolvedValue({
      ...mockPayment,
      status: PaymentStatusEnum.APPROVED,
    } as any)
    vi.mocked(prismaClient.attendance.upsert).mockResolvedValue({} as any)

    const result = await approvePaymentVerification(paymentId)

    expect(result.success).toBe(true)
    expect(result.message).toBe('Payment approved successfully')
    expect(prismaClient.paymentVerification.update).toHaveBeenCalledWith({
      where: { id: paymentId },
      data: {
        status: PaymentStatusEnum.APPROVED,
        verifiedBy: 'test-user-id',
        verifiedAt: expect.any(Date),
      },
    })
    expect(prismaClient.attendance.upsert).toHaveBeenCalledWith({
      where: {
        attendeeId_webinarId: {
          attendeeId: 'attendee-id',
          webinarId: 'webinar-id',
        },
      },
      update: {
        attendedType: 'CONVERTED',
      },
      create: {
        attendeeId: 'attendee-id',
        webinarId: 'webinar-id',
        attendedType: 'CONVERTED',
      },
    })
  })

  it('should reject unauthorized approval attempts', async () => {
    const paymentId = 'payment-id'
    const mockPayment = {
      id: paymentId,
      webinar: {
        presenterId: 'different-user-id',
      },
    }

    vi.mocked(prismaClient.paymentVerification.findUnique).mockResolvedValue(mockPayment as any)

    const result = await approvePaymentVerification(paymentId)

    expect(result.success).toBe(false)
    expect(result.error).toBe('Unauthorized to verify this payment')
    expect(result.status).toBe(403)
  })

  it('should reject approval of already processed payment', async () => {
    const paymentId = 'payment-id'
    const mockPayment = {
      id: paymentId,
      status: PaymentStatusEnum.APPROVED,
      webinar: {
        presenterId: 'test-user-id',
      },
    }

    vi.mocked(prismaClient.paymentVerification.findUnique).mockResolvedValue(mockPayment as any)

    const result = await approvePaymentVerification(paymentId)

    expect(result.success).toBe(false)
    expect(result.error).toBe('Payment is already approved')
    expect(result.status).toBe(400)
  })
})

describe('rejectPaymentVerification', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(onAuthenticateUser).mockResolvedValue(mockAuthenticatedUser)
  })

  it('should successfully reject payment with reason', async () => {
    const paymentId = 'payment-id'
    const rejectionReason = 'Invalid transaction details'
    const mockPayment = {
      id: paymentId,
      attendeeId: 'attendee-id',
      webinarId: 'webinar-id',
      status: PaymentStatusEnum.PENDING,
      webinar: {
        presenterId: 'test-user-id',
        title: 'Test Webinar',
        startTime: new Date(),
      },
      attendee: {
        name: 'Test Attendee',
        email: 'attendee@example.com',
      },
    }

    vi.mocked(prismaClient.paymentVerification.findUnique).mockResolvedValue(mockPayment as any)
    vi.mocked(prismaClient.paymentVerification.update).mockResolvedValue({
      ...mockPayment,
      status: PaymentStatusEnum.REJECTED,
      rejectionReason,
    } as any)
    vi.mocked(prismaClient.attendance.upsert).mockResolvedValue({} as any)

    const result = await rejectPaymentVerification(paymentId, rejectionReason)

    expect(result.success).toBe(true)
    expect(result.message).toBe('Payment rejected successfully')
    expect(prismaClient.paymentVerification.update).toHaveBeenCalledWith({
      where: { id: paymentId },
      data: {
        status: PaymentStatusEnum.REJECTED,
        verifiedBy: 'test-user-id',
        verifiedAt: expect.any(Date),
        rejectionReason,
      },
    })
    expect(prismaClient.attendance.upsert).toHaveBeenCalledWith({
      where: {
        attendeeId_webinarId: {
          attendeeId: 'attendee-id',
          webinarId: 'webinar-id',
        },
      },
      update: {
        attendedType: 'PAYMENT_REJECTED',
      },
      create: {
        attendeeId: 'attendee-id',
        webinarId: 'webinar-id',
        attendedType: 'PAYMENT_REJECTED',
      },
    })
  })
})

describe('getAttendeePaymentStatus', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should return payment status for attendee', async () => {
    const attendeeId = 'attendee-id'
    const webinarId = 'webinar-id'
    const mockPayment = {
      id: 'payment-id',
      transactionId: 'TXN123456789',
      amount: new Decimal('99.00'),
      status: PaymentStatusEnum.APPROVED,
      createdAt: new Date('2023-12-20T10:00:00Z'),
      verifiedAt: new Date('2023-12-21T10:00:00Z'),
      rejectionReason: null,
      product: {
        name: 'Test Product',
        price: new Decimal('99.00'),
      },
      webinar: {
        title: 'Test Webinar',
        startTime: new Date('2023-12-25T10:00:00Z'),
      },
      verifier: {
        name: 'Test Presenter',
      },
    }

    vi.mocked(prismaClient.paymentVerification.findFirst).mockResolvedValue(mockPayment as any)

    const result = await getAttendeePaymentStatus(attendeeId, webinarId)

    expect(result.success).toBe(true)
    expect(result.paymentStatus).toEqual({
      id: 'payment-id',
      transactionId: 'TXN123456789',
      amount: new Decimal('99.00'),
      status: PaymentStatusEnum.APPROVED,
      submittedAt: new Date('2023-12-20T10:00:00Z'),
      verifiedAt: new Date('2023-12-21T10:00:00Z'),
      verifiedBy: 'Test Presenter',
      rejectionReason: null,
      product: {
        name: 'Test Product',
        price: new Decimal('99.00'),
      },
      webinar: {
        title: 'Test Webinar',
        startTime: new Date('2023-12-25T10:00:00Z'),
      },
    })
  })

  it('should return null when no payment found', async () => {
    vi.mocked(prismaClient.paymentVerification.findFirst).mockResolvedValue(null)

    const result = await getAttendeePaymentStatus('attendee-id', 'webinar-id')

    expect(result.success).toBe(true)
    expect(result.paymentStatus).toBe(null)
    expect(result.message).toBe('No payment submission found')
  })

  it('should validate required parameters', async () => {
    const result = await getAttendeePaymentStatus('', 'webinar-id')

    expect(result.success).toBe(false)
    expect(result.error).toBe('Attendee ID and Webinar ID are required')
    expect(result.status).toBe(400)
  })
})

describe('notifyAttendeePaymentStatus', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(onAuthenticateUser).mockResolvedValue(mockAuthenticatedUser)
  })

  it('should send approval notification email', async () => {
    const mockPayment = {
      id: 'payment-id',
      attendeeId: 'attendee-id',
      webinarId: 'webinar-id',
      transactionId: 'TXN123456789',
      amount: new Decimal('99.00'),
      attendee: {
        name: 'Test Attendee',
        email: 'attendee@example.com',
      },
      webinar: {
        title: 'Test Webinar',
        startTime: new Date('2023-12-25T10:00:00Z'),
        presenterId: 'test-user-id',
      },
      product: {
        name: 'Test Product',
      },
    }

    const mockResend = {
      emails: {
        send: vi.fn().mockResolvedValue({ id: 'email-id' }),
      },
    }

    vi.mocked(prismaClient.paymentVerification.findUnique).mockResolvedValue(mockPayment as any)
    
    // Mock the Resend constructor to return our mock
    const { Resend } = await import('resend')
    vi.mocked(Resend).mockImplementation(() => mockResend as any)

    const result = await notifyAttendeePaymentStatus('attendee-id', 'payment-id', 'APPROVED')

    expect(result.success).toBe(true)
    expect(result.message).toBe('Notification sent successfully')
    expect(mockResend.emails.send).toHaveBeenCalledWith({
      from: 'Spotlight <kuldeep@kuldeepsaini.dev>',
      to: ['attendee@example.com'],
      subject: 'Payment Approved - Test Webinar',
      react: expect.any(Function),
    })
  })

  it('should send rejection notification email', async () => {
    const mockPayment = {
      id: 'payment-id',
      attendeeId: 'attendee-id',
      webinarId: 'webinar-id',
      transactionId: 'TXN123456789',
      amount: new Decimal('99.00'),
      rejectionReason: 'Invalid transaction details',
      attendee: {
        name: 'Test Attendee',
        email: 'attendee@example.com',
      },
      webinar: {
        title: 'Test Webinar',
        startTime: new Date('2023-12-25T10:00:00Z'),
        presenterId: 'test-user-id',
      },
      product: {
        name: 'Test Product',
      },
    }

    const mockResend = {
      emails: {
        send: vi.fn().mockResolvedValue({ id: 'email-id' }),
      },
    }

    vi.mocked(prismaClient.paymentVerification.findUnique).mockResolvedValue(mockPayment as any)
    
    const { Resend } = await import('resend')
    vi.mocked(Resend).mockImplementation(() => mockResend as any)

    const result = await notifyAttendeePaymentStatus('attendee-id', 'payment-id', 'REJECTED')

    expect(result.success).toBe(true)
    expect(mockResend.emails.send).toHaveBeenCalledWith({
      from: 'Spotlight <kuldeep@kuldeepsaini.dev>',
      to: ['attendee@example.com'],
      subject: 'Payment Verification Failed - Test Webinar',
      react: expect.any(Function),
    })
  })
})