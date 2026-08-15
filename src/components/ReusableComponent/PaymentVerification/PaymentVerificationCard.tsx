"use client"

import React, { useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { AlertCircle, CheckCircle, Clock, User, CreditCard, Calendar, X } from "lucide-react"
import { toast } from "sonner"
import { approvePaymentVerification, rejectPaymentVerification } from "@/action/payment"
import { format } from "date-fns"
import { Decimal } from "@prisma/client/runtime/library"

type PaymentVerificationData = {
  id: string
  transactionId: string
  amount: Decimal
  status: string
  createdAt: Date
  attendee: {
    id: string
    name: string
    email: string
  }
  webinar: {
    id: string
    title: string
  }
  product: {
    id: string
    name: string
    price: Decimal
  }
}

type Props = {
  payment: PaymentVerificationData
  onPaymentUpdate: () => void
}

const PaymentVerificationCard = ({ payment, onPaymentUpdate }: Props) => {
  const [isApproving, setIsApproving] = useState(false)
  const [isRejecting, setIsRejecting] = useState(false)
  const [showRejectDialog, setShowRejectDialog] = useState(false)
  const [rejectionReason, setRejectionReason] = useState("")

  const handleApprove = async () => {
    setIsApproving(true)
    try {
      const result = await approvePaymentVerification(payment.id)
      
      if (result.success) {
        toast.success("Payment approved successfully!")
        onPaymentUpdate()
      } else {
        toast.error(result.error || "Failed to approve payment")
      }
    } catch (error) {
      console.error("Error approving payment:", error)
      toast.error("Failed to approve payment")
    } finally {
      setIsApproving(false)
    }
  }

  const handleReject = async () => {
    if (!rejectionReason.trim()) {
      toast.error("Please provide a reason for rejection")
      return
    }

    setIsRejecting(true)
    try {
      const result = await rejectPaymentVerification(payment.id, rejectionReason.trim())
      
      if (result.success) {
        toast.success("Payment rejected successfully!")
        setShowRejectDialog(false)
        setRejectionReason("")
        onPaymentUpdate()
      } else {
        toast.error(result.error || "Failed to reject payment")
      }
    } catch (error) {
      console.error("Error rejecting payment:", error)
      toast.error("Failed to reject payment")
    } finally {
      setIsRejecting(false)
    }
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "PENDING":
        return <Badge variant="secondary" className="bg-yellow-100 text-yellow-800"><Clock className="w-3 h-3 mr-1" />Pending</Badge>
      case "APPROVED":
        return <Badge variant="secondary" className="bg-green-100 text-green-800"><CheckCircle className="w-3 h-3 mr-1" />Approved</Badge>
      case "REJECTED":
        return <Badge variant="secondary" className="bg-red-100 text-red-800"><X className="w-3 h-3 mr-1" />Rejected</Badge>
      default:
        return <Badge variant="secondary">{status}</Badge>
    }
  }

  return (
    <Card className="w-full">
      <CardHeader className="pb-3">
        <div className="flex justify-between items-start">
          <CardTitle className="text-lg font-semibold">{payment.webinar.title}</CardTitle>
          {getStatusBadge(payment.status)}
        </div>
      </CardHeader>
      
      <CardContent className="space-y-4">
        {/* Attendee Information */}
        <div className="flex items-center space-x-3">
          <User className="w-4 h-4 text-muted-foreground" />
          <div>
            <p className="font-medium">{payment.attendee.name}</p>
            <p className="text-sm text-muted-foreground">{payment.attendee.email}</p>
          </div>
        </div>

        {/* Transaction Details */}
        <div className="grid grid-cols-2 gap-4">
          <div className="flex items-center space-x-2">
            <CreditCard className="w-4 h-4 text-muted-foreground" />
            <div>
              <p className="text-sm text-muted-foreground">Transaction ID</p>
              <p className="font-mono text-sm">{payment.transactionId}</p>
            </div>
          </div>
          
          <div className="flex items-center space-x-2">
            <Calendar className="w-4 h-4 text-muted-foreground" />
            <div>
              <p className="text-sm text-muted-foreground">Submitted</p>
              <p className="text-sm">{format(new Date(payment.createdAt), "MMM dd, yyyy 'at' HH:mm")}</p>
            </div>
          </div>
        </div>

        {/* Product and Amount */}
        <div className="bg-muted/50 p-3 rounded-lg">
          <div className="flex justify-between items-center">
            <div>
              <p className="font-medium">{payment.product.name}</p>
              <p className="text-sm text-muted-foreground">Product</p>
            </div>
            <div className="text-right">
              <p className="font-semibold text-lg">₹{payment.amount.toString()}</p>
              <p className="text-sm text-muted-foreground">Amount Paid</p>
            </div>
          </div>
        </div>

        {/* Action Buttons - Only show for pending payments */}
        {payment.status === "PENDING" && (
          <div className="flex space-x-3 pt-2">
            <Button 
              onClick={handleApprove}
              disabled={isApproving || isRejecting}
              className="flex-1 bg-green-600 hover:bg-green-700"
            >
              {isApproving ? (
                <>
                  <Clock className="w-4 h-4 mr-2 animate-spin" />
                  Approving...
                </>
              ) : (
                <>
                  <CheckCircle className="w-4 h-4 mr-2" />
                  Approve
                </>
              )}
            </Button>
            
            <Dialog open={showRejectDialog} onOpenChange={setShowRejectDialog}>
              <DialogTrigger asChild>
                <Button 
                  variant="destructive"
                  disabled={isApproving || isRejecting}
                  className="flex-1"
                >
                  <X className="w-4 h-4 mr-2" />
                  Reject
                </Button>
              </DialogTrigger>
              
              <DialogContent className="sm:max-w-md">
                <DialogHeader>
                  <DialogTitle>Reject Payment Verification</DialogTitle>
                </DialogHeader>
                
                <div className="space-y-4">
                  <div className="bg-red-50 border border-red-200 rounded-lg p-3">
                    <div className="flex items-center space-x-2">
                      <AlertCircle className="w-4 h-4 text-red-600" />
                      <p className="text-sm text-red-800">
                        This action will reject the payment and notify the attendee.
                      </p>
                    </div>
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="rejectionReason">Reason for Rejection *</Label>
                    <Textarea
                      id="rejectionReason"
                      value={rejectionReason}
                      onChange={(e) => setRejectionReason(e.target.value)}
                      placeholder="Please provide a clear reason for rejecting this payment..."
                      className="min-h-[100px]"
                    />
                  </div>
                </div>
                
                <DialogFooter>
                  <Button 
                    variant="outline" 
                    onClick={() => setShowRejectDialog(false)}
                    disabled={isRejecting}
                  >
                    Cancel
                  </Button>
                  <Button 
                    variant="destructive"
                    onClick={handleReject}
                    disabled={isRejecting || !rejectionReason.trim()}
                  >
                    {isRejecting ? (
                      <>
                        <Clock className="w-4 h-4 mr-2 animate-spin" />
                        Rejecting...
                      </>
                    ) : (
                      "Confirm Rejection"
                    )}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

export default PaymentVerificationCard