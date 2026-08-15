"use client"

import React from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { 
  CheckCircle, 
  Clock, 
  XCircle, 
  CreditCard, 
  Calendar, 
  AlertCircle,
  RefreshCw
} from "lucide-react"
import { format } from "date-fns"
import { Decimal } from "@prisma/client/runtime/library"

type PaymentStatusData = {
  id: string
  transactionId: string
  amount: Decimal
  status: 'PENDING' | 'APPROVED' | 'REJECTED'
  submittedAt: Date
  verifiedAt?: Date | null
  verifiedBy?: string | null
  rejectionReason?: string | null
  product: {
    name: string
    price: Decimal
  }
  webinar: {
    title: string
    startTime: Date
  }
}

type Props = {
  paymentStatus: PaymentStatusData | null
  attendeeId: string
  webinarId: string
  isLoading?: boolean
  onRefresh?: () => void
}

const PaymentStatus = ({ paymentStatus, attendeeId, webinarId, isLoading, onRefresh }: Props) => {
  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'PENDING':
        return <Clock className="w-5 h-5 text-yellow-600" />
      case 'APPROVED':
        return <CheckCircle className="w-5 h-5 text-green-600" />
      case 'REJECTED':
        return <XCircle className="w-5 h-5 text-red-600" />
      default:
        return <AlertCircle className="w-5 h-5 text-gray-500" />
    }
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'PENDING':
        return (
          <Badge variant="secondary" className="bg-yellow-100 text-yellow-800">
            <Clock className="w-3 h-3 mr-1" />
            Under Review
          </Badge>
        )
      case 'APPROVED':
        return (
          <Badge variant="secondary" className="bg-green-100 text-green-800">
            <CheckCircle className="w-3 h-3 mr-1" />
            Approved
          </Badge>
        )
      case 'REJECTED':
        return (
          <Badge variant="secondary" className="bg-red-100 text-red-800">
            <XCircle className="w-3 h-3 mr-1" />
            Rejected
          </Badge>
        )
      default:
        return <Badge variant="secondary">{status}</Badge>
    }
  }

  const getStatusMessage = (status: string, rejectionReason?: string | null) => {
    switch (status) {
      case 'PENDING':
        return {
          title: "Payment Under Review",
          message: "Your payment is being verified by the presenter. This usually takes up to 24 hours. You will be notified once the verification is complete.",
          variant: "default" as const
        }
      case 'APPROVED':
        return {
          title: "Payment Approved!",
          message: "Your payment has been verified and approved. You now have full access to the webinar content.",
          variant: "default" as const
        }
      case 'REJECTED':
        return {
          title: "Payment Verification Failed",
          message: rejectionReason || "Your payment could not be verified. Please contact support or try submitting a new payment.",
          variant: "destructive" as const
        }
      default:
        return {
          title: "Unknown Status",
          message: "Please contact support for assistance.",
          variant: "default" as const
        }
    }
  }

  if (isLoading) {
    return (
      <Card className="w-full">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <RefreshCw className="w-5 h-5 animate-spin" />
            Loading Payment Status...
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            <div className="h-4 bg-muted animate-pulse rounded" />
            <div className="h-4 bg-muted animate-pulse rounded w-3/4" />
            <div className="h-4 bg-muted animate-pulse rounded w-1/2" />
          </div>
        </CardContent>
      </Card>
    )
  }

  if (!paymentStatus) {
    return (
      <Card className="w-full">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CreditCard className="w-5 h-5" />
            Payment Status
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              No payment submission found for this webinar. If you have made a payment, please ensure you submitted the correct transaction ID.
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    )
  }

  const statusInfo = getStatusMessage(paymentStatus.status, paymentStatus.rejectionReason)

  return (
    <div className="space-y-6">
      {/* Main Status Card */}
      <Card className="w-full">
        <CardHeader>
          <div className="flex justify-between items-start">
            <CardTitle className="flex items-center gap-2">
              {getStatusIcon(paymentStatus.status)}
              Payment Status
            </CardTitle>
            {getStatusBadge(paymentStatus.status)}
          </div>
        </CardHeader>
        
        <CardContent className="space-y-6">
          {/* Status Alert */}
          <Alert variant={statusInfo.variant}>
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              <div>
                <p className="font-medium mb-1">{statusInfo.title}</p>
                <p>{statusInfo.message}</p>
              </div>
            </AlertDescription>
          </Alert>

          {/* Payment Details */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Transaction Information */}
            <div className="space-y-4">
              <h4 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide">
                Transaction Details
              </h4>
              
              <div className="space-y-3">
                <div>
                  <p className="text-sm text-muted-foreground">Transaction ID</p>
                  <p className="font-mono text-sm break-all">{paymentStatus.transactionId}</p>
                </div>
                
                <div>
                  <p className="text-sm text-muted-foreground">Amount Paid</p>
                  <p className="text-lg font-semibold">₹{paymentStatus.amount.toString()}</p>
                </div>
                
                <div>
                  <p className="text-sm text-muted-foreground">Submitted On</p>
                  <p className="text-sm">{format(new Date(paymentStatus.submittedAt), "PPpp")}</p>
                </div>
                
                {paymentStatus.verifiedAt && (
                  <div>
                    <p className="text-sm text-muted-foreground">Verified On</p>
                    <p className="text-sm">{format(new Date(paymentStatus.verifiedAt), "PPpp")}</p>
                  </div>
                )}
                
                {paymentStatus.verifiedBy && (
                  <div>
                    <p className="text-sm text-muted-foreground">Verified By</p>
                    <p className="text-sm">{paymentStatus.verifiedBy}</p>
                  </div>
                )}
              </div>
            </div>

            {/* Webinar Information */}
            <div className="space-y-4">
              <h4 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide">
                Purchase Details
              </h4>
              
              <div className="space-y-3">
                <div>
                  <p className="text-sm text-muted-foreground">Webinar</p>
                  <p className="font-medium">{paymentStatus.webinar.title}</p>
                </div>
                
                <div>
                  <p className="text-sm text-muted-foreground">Product</p>
                  <p className="text-sm">{paymentStatus.product.name}</p>
                </div>
                
                <div>
                  <p className="text-sm text-muted-foreground">Webinar Date</p>
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-muted-foreground" />
                    <p className="text-sm">{format(new Date(paymentStatus.webinar.startTime), "PPpp")}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Rejection Reason */}
          {paymentStatus.status === 'REJECTED' && paymentStatus.rejectionReason && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4">
              <h4 className="font-medium text-red-800 mb-2">Rejection Reason</h4>
              <p className="text-sm text-red-700">{paymentStatus.rejectionReason}</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Help Section */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Need Help?</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3 text-sm">
            <p><strong>Payment Pending:</strong> Your payment is being reviewed. Please wait for verification.</p>
            <p><strong>Payment Rejected:</strong> Contact the presenter or try submitting a new payment with the correct transaction details.</p>
            <p><strong>Technical Issues:</strong> If you're experiencing any problems, please reach out to our support team.</p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

export default PaymentStatus