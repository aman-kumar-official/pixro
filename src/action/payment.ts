"use server"

import { prismaClient } from "@/lib/prismaClient"
import { onAuthenticateUser } from "./auth"
import { PaymentStatusEnum } from "../../prisma/generated/client"
import { checkRateLimit } from "@/lib/utils/rate-limit"
import { Resend } from "resend"
import PaymentApprovedEmail from "@/lib/PaymentApprovedEmailTemplate"
import PaymentRejectedEmail from "@/lib/PaymentRejectedEmailTemplate"
import { format } from "date-fns"

const resend = new Resend(process.env.RESEND_API_KEY);

/**
 * Submits a payment verification request
 */
export const submitPaymentVerification = async (data: {
  attendeeId: string
  webinarId: string
  productId: string
  transactionId: string
  amount: number
}) => {
  try {
    const currentUser = await onAuthenticateUser()

    if (!currentUser.user) {
      return {
        success: false,
        error: "User not authenticated",
        status: 401
      }
    }

    // Check rate limit for payment submissions
    const rateLimitCheck = checkRateLimit(currentUser.user.id, 'PAYMENT_SUBMISSION')
    if (!rateLimitCheck.allowed) {
      return {
        success: false,
        error: "Too many payment submissions. Please try again later.",
        status: 429
      }
    }

    const { attendeeId, webinarId, productId, transactionId, amount } = data

    // Validate required fields
    if (!attendeeId || !webinarId || !productId || !transactionId || !amount) {
      return {
        success: false,
        error: "All fields are required",
        status: 400
      }
    }

    // Validate transaction ID format (basic validation)
    if (transactionId.length < 8) {
      return {
        success: false,
        error: "Invalid transaction ID format",
        status: 400
      }
    }

    // Check if transaction ID already exists
    const existingPayment = await prismaClient.paymentVerification.findUnique({
      where: { transactionId }
    })

    if (existingPayment) {
      return {
        success: false,
        error: "This transaction ID has already been submitted",
        status: 400
      }
    }

    // Verify the webinar exists and is accessible
    const webinar = await prismaClient.webinar.findUnique({
      where: { id: webinarId },
      include: { product: true }
    })

    if (!webinar) {
      return {
        success: false,
        error: "Webinar not found",
        status: 404
      }
    }

    if (!webinar.product) {
      return {
        success: false,
        error: "No product associated with this webinar",
        status: 400
      }
    }

    // Verify the product ID matches and amount is correct
    if (webinar.product.id !== productId) {
      return {
        success: false,
        error: "Product mismatch",
        status: 400
      }
    }

    const expectedAmount = Number(webinar.product.price)
    if (Math.abs(expectedAmount - amount) > 0.01) { // Allow small floating point differences
      return {
        success: false,
        error: "Amount mismatch",
        status: 400
      }
    }

    // Verify attendee exists
    const attendee = await prismaClient.attendee.findUnique({
      where: { id: attendeeId }
    })

    if (!attendee) {
      return {
        success: false,
        error: "Attendee not found",
        status: 404
      }
    }

    // Create payment verification record
    const paymentVerification = await prismaClient.paymentVerification.create({
      data: {
        attendeeId,
        webinarId,
        productId,
        transactionId: transactionId.trim(),
        amount: expectedAmount,
        status: PaymentStatusEnum.PENDING
      }
    })

    // Update attendee status to PAYMENT_PENDING if needed
    await prismaClient.attendance.upsert({
      where: {
        attendeeId_webinarId: {
          attendeeId,
          webinarId
        }
      },
      update: {
        attendedType: "PAYMENT_PENDING"
      },
      create: {
        attendeeId,
        webinarId,
        attendedType: "PAYMENT_PENDING"
      }
    })

    return {
      success: true,
      message: "Payment verification submitted successfully",
      paymentId: paymentVerification.id,
      status: 200
    }

  } catch (error) {
    console.error("Error submitting payment verification:", error)
    return {
      success: false,
      error: "Failed to submit payment verification",
      status: 500
    }
  }
}

/**
 * Gets payment status for an attendee
 */
export const getPaymentStatus = async (attendeeId: string, webinarId: string) => {
  try {
    const currentUser = await onAuthenticateUser()

    if (!currentUser.user) {
      return {
        success: false,
        error: "User not authenticated",
        status: 401
      }
    }

    const paymentVerification = await prismaClient.paymentVerification.findFirst({
      where: {
        attendeeId,
        webinarId
      },
      orderBy: {
        createdAt: 'desc'
      }
    })

    return {
      success: true,
      payment: paymentVerification,
      status: 200
    }

  } catch (error) {
    console.error("Error fetching payment status:", error)
    return {
      success: false,
      error: "Failed to fetch payment status",
      status: 500
    }
  }
}

/**
 * Gets all pending payments for a presenter to verify
 */
export const getPendingPaymentVerifications = async () => {
  try {
    const currentUser = await onAuthenticateUser()

    if (!currentUser.user) {
      return {
        success: false,
        error: "User not authenticated",
        status: 401
      }
    }

    // Get pending payments for webinars where the current user is the presenter
    const pendingPayments = await prismaClient.paymentVerification.findMany({
      where: {
        status: PaymentStatusEnum.PENDING,
        webinar: {
          presenterId: currentUser.user.id
        }
      },
      include: {
        attendee: {
          select: {
            id: true,
            name: true,
            email: true
          }
        },
        webinar: {
          select: {
            id: true,
            title: true
          }
        },
        product: {
          select: {
            id: true,
            name: true,
            price: true
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      }
    })

    return {
      success: true,
      payments: pendingPayments,
      status: 200
    }

  } catch (error) {
    console.error("Error fetching pending payments:", error)
    return {
      success: false,
      error: "Failed to fetch pending payments",
      status: 500
    }
  }
}

/**
 * Approves a payment verification
 */
export const approvePaymentVerification = async (paymentId: string) => {
  try {
    const currentUser = await onAuthenticateUser()

    if (!currentUser.user) {
      return {
        success: false,
        error: "User not authenticated",
        status: 401
      }
    }

    // Get the payment verification record
    const payment = await prismaClient.paymentVerification.findUnique({
      where: { id: paymentId },
      include: {
        webinar: {
          select: {
            presenterId: true,
            title: true
          }
        },
        attendee: {
          select: {
            name: true,
            email: true
          }
        }
      }
    })

    if (!payment) {
      return {
        success: false,
        error: "Payment verification not found",
        status: 404
      }
    }

    // Verify that the current user is the presenter of the webinar
    if (payment.webinar.presenterId !== currentUser.user.id) {
      return {
        success: false,
        error: "Unauthorized to verify this payment",
        status: 403
      }
    }

    // Check if payment is already processed
    if (payment.status !== PaymentStatusEnum.PENDING) {
      return {
        success: false,
        error: `Payment is already ${payment.status.toLowerCase()}`,
        status: 400
      }
    }

    // Update payment status to approved
    const updatedPayment = await prismaClient.paymentVerification.update({
      where: { id: paymentId },
      data: {
        status: PaymentStatusEnum.APPROVED,
        verifiedBy: currentUser.user.id,
        verifiedAt: new Date()
      }
    })

    // Update attendee status to CONVERTED
    await prismaClient.attendance.upsert({
      where: {
        attendeeId_webinarId: {
          attendeeId: payment.attendeeId,
          webinarId: payment.webinarId
        }
      },
      update: {
        attendedType: "CONVERTED"
      },
      create: {
        attendeeId: payment.attendeeId,
        webinarId: payment.webinarId,
        attendedType: "CONVERTED"
      }
    })

    // TODO: Send notification email to attendee about approval
    console.log(`Payment approved for ${payment.attendee.name} (${payment.attendee.email})`)
    
    // Send notification to attendee
    await notifyAttendeePaymentStatus(payment.attendeeId, paymentId, 'APPROVED')

    return {
      success: true,
      message: "Payment approved successfully",
      payment: updatedPayment,
      status: 200
    }

  } catch (error) {
    console.error("Error approving payment:", error)
    return {
      success: false,
      error: "Failed to approve payment",
      status: 500
    }
  }
}

/**
 * Rejects a payment verification
 */
export const rejectPaymentVerification = async (paymentId: string, rejectionReason?: string) => {
  try {
    const currentUser = await onAuthenticateUser()

    if (!currentUser.user) {
      return {
        success: false,
        error: "User not authenticated",
        status: 401
      }
    }

    // Get the payment verification record
    const payment = await prismaClient.paymentVerification.findUnique({
      where: { id: paymentId },
      include: {
        webinar: {
          select: {
            presenterId: true,
            title: true
          }
        },
        attendee: {
          select: {
            name: true,
            email: true
          }
        }
      }
    })

    if (!payment) {
      return {
        success: false,
        error: "Payment verification not found",
        status: 404
      }
    }

    // Verify that the current user is the presenter of the webinar
    if (payment.webinar.presenterId !== currentUser.user.id) {
      return {
        success: false,
        error: "Unauthorized to verify this payment",
        status: 403
      }
    }

    // Check if payment is already processed
    if (payment.status !== PaymentStatusEnum.PENDING) {
      return {
        success: false,
        error: `Payment is already ${payment.status.toLowerCase()}`,
        status: 400
      }
    }

    // Update payment status to rejected
    const updatedPayment = await prismaClient.paymentVerification.update({
      where: { id: paymentId },
      data: {
        status: PaymentStatusEnum.REJECTED,
        verifiedBy: currentUser.user.id,
        verifiedAt: new Date(),
        rejectionReason: rejectionReason || "Payment verification failed"
      }
    })

    // Update attendee status to PAYMENT_REJECTED
    await prismaClient.attendance.upsert({
      where: {
        attendeeId_webinarId: {
          attendeeId: payment.attendeeId,
          webinarId: payment.webinarId
        }
      },
      update: {
        attendedType: "PAYMENT_REJECTED"
      },
      create: {
        attendeeId: payment.attendeeId,
        webinarId: payment.webinarId,
        attendedType: "PAYMENT_REJECTED"
      }
    })

    // TODO: Send notification email to attendee about rejection
    console.log(`Payment rejected for ${payment.attendee.name} (${payment.attendee.email}): ${rejectionReason}`)
    
    // Send notification to attendee
    await notifyAttendeePaymentStatus(payment.attendeeId, paymentId, 'REJECTED')

    return {
      success: true,
      message: "Payment rejected successfully",
      payment: updatedPayment,
      status: 200
    }

  } catch (error) {
    console.error("Error rejecting payment:", error)
    return {
      success: false,
      error: "Failed to reject payment",
      status: 500
    }
  }
}

/**
 * Gets payment status for a specific attendee and webinar
 */
export const getAttendeePaymentStatus = async (attendeeId: string, webinarId: string) => {
  try {
    // Note: This is a public endpoint that doesn't require authentication
    // since attendees might not be logged in users
    
    if (!attendeeId || !webinarId) {
      return {
        success: false,
        error: "Attendee ID and Webinar ID are required",
        status: 400
      }
    }

    // Get the most recent payment verification for this attendee and webinar
    const paymentVerification = await prismaClient.paymentVerification.findFirst({
      where: {
        attendeeId,
        webinarId
      },
      include: {
        product: {
          select: {
            name: true,
            price: true
          }
        },
        webinar: {
          select: {
            title: true,
            startTime: true
          }
        },
        verifier: {
          select: {
            name: true
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      }
    })

    if (!paymentVerification) {
      return {
        success: true,
        paymentStatus: null,
        message: "No payment submission found",
        status: 200
      }
    }

    return {
      success: true,
      paymentStatus: {
        id: paymentVerification.id,
        transactionId: paymentVerification.transactionId,
        amount: paymentVerification.amount,
        status: paymentVerification.status,
        submittedAt: paymentVerification.createdAt,
        verifiedAt: paymentVerification.verifiedAt,
        verifiedBy: paymentVerification.verifier?.name,
        rejectionReason: paymentVerification.rejectionReason,
        product: paymentVerification.product,
        webinar: {
          title: paymentVerification.webinar.title,
          startTime: paymentVerification.webinar.startTime
        }
      },
      status: 200
    }

  } catch (error) {
    console.error("Error fetching attendee payment status:", error)
    return {
      success: false,
      error: "Failed to fetch payment status",
      status: 500
    }
  }
}

/**
 * Gets all payment submissions for a specific attendee (across all webinars)
 */
export const getAttendeePaymentHistory = async (attendeeId: string) => {
  try {
    if (!attendeeId) {
      return {
        success: false,
        error: "Attendee ID is required",
        status: 400
      }
    }

    const paymentHistory = await prismaClient.paymentVerification.findMany({
      where: {
        attendeeId
      },
      include: {
        product: {
          select: {
            name: true,
            price: true
          }
        },
        webinar: {
          select: {
            title: true,
            startTime: true
          }
        },
        verifier: {
          select: {
            name: true
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      }
    })

    const formattedHistory = paymentHistory.map(payment => ({
      id: payment.id,
      transactionId: payment.transactionId,
      amount: payment.amount,
      status: payment.status,
      submittedAt: payment.createdAt,
      verifiedAt: payment.verifiedAt,
      verifiedBy: payment.verifier?.name,
      rejectionReason: payment.rejectionReason,
      product: payment.product,
      webinar: {
        title: payment.webinar.title,
        startTime: payment.webinar.startTime
      }
    }))

    return {
      success: true,
      payments: formattedHistory,
      status: 200
    }

  } catch (error) {
    console.error("Error fetching attendee payment history:", error)
    return {
      success: false,
      error: "Failed to fetch payment history",
      status: 500
    }
  }
}

/**
 * Sends notification to attendee about payment status change
 */
export const notifyAttendeePaymentStatus = async (
  attendeeId: string,
  paymentId: string,
  status: 'APPROVED' | 'REJECTED'
) => {
  try {
    const currentUser = await onAuthenticateUser()

    if (!currentUser.user) {
      return {
        success: false,
        error: "User not authenticated",
        status: 401
      }
    }

    // Get payment and attendee details
    const payment = await prismaClient.paymentVerification.findUnique({
      where: { id: paymentId },
      include: {
        attendee: true,
        webinar: {
          select: {
            title: true,
            presenterId: true,
            startTime: true
          }
        },
        product: {
          select: {
            name: true
          }
        }
      }
    })

    if (!payment) {
      return {
        success: false,
        error: "Payment not found",
        status: 404
      }
    }

    // Verify that the current user is the presenter
    if (payment.webinar.presenterId !== currentUser.user.id) {
      return {
        success: false,
        error: "Unauthorized to send notifications for this payment",
        status: 403
      }
    }

    // Format date for email
    const formattedDate = format(new Date(payment.webinar.startTime), 'PPP p')
    
    // Send email notification using Resend
    try {
      if (status === 'APPROVED') {
        await resend.emails.send({
          from: "Spotlight <kuldeep@kuldeepsaini.dev>",
          to: [payment.attendee.email],
          subject: `Payment Approved - ${payment.webinar.title}`,
          react: PaymentApprovedEmail({
            attendeeName: payment.attendee.name || 'Attendee',
            webinarTitle: payment.webinar.title,
            webinarStartTime: formattedDate,
            transactionId: payment.transactionId,
            amount: payment.amount.toString(),
            webinarUrl: `${process.env.NEXT_PUBLIC_URL}/live-webinar/${payment.webinarId}`
          })
        })
      } else {
        await resend.emails.send({
          from: "Spotlight <kuldeep@kuldeepsaini.dev>",
          to: [payment.attendee.email],
          subject: `Payment Verification Failed - ${payment.webinar.title}`,
          react: PaymentRejectedEmail({
            attendeeName: payment.attendee.name || 'Attendee',
            webinarTitle: payment.webinar.title,
            webinarStartTime: formattedDate,
            transactionId: payment.transactionId,
            amount: payment.amount.toString(),
            rejectionReason: payment.rejectionReason || 'Payment verification failed'
          })
        })
      }
      
      console.log(`Email notification sent to ${payment.attendee.email} for payment ${status.toLowerCase()}`)
      
    } catch (emailError) {
      console.error("Error sending email notification:", emailError)
      // Don't fail the entire operation if email fails
    }

    return {
      success: true,
      message: "Notification sent successfully",
      status: 200
    }

  } catch (error) {
    console.error("Error sending payment notification:", error)
    return {
      success: false,
      error: "Failed to send notification",
      status: 500
    }
  }
}