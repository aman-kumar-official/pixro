"use client"

import React, { useState, useEffect } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Copy, Loader2, QrCode, AlertCircle, CheckCircle, Tag, X } from "lucide-react"
import { toast } from "sonner"
import type { WebinarWithPresenter } from "@/lib/type"
import { Product } from "../../../../prisma/generated/client"
import { submitPaymentVerification } from "@/action/payment"
import { validateCouponForUser, applyCouponCode, type CouponApplication } from "@/action/coupon"

type Props = {
  open?: boolean
  onOpenChange?: (open: boolean) => void
  trigger?: React.ReactNode
  webinar: WebinarWithPresenter
  product: Product
  userId: string
  presenterQrCodeUrl?: string | null
}

const UpiPaymentDialog = ({ 
  open, 
  onOpenChange, 
  trigger, 
  webinar, 
  product, 
  userId, 
  presenterQrCodeUrl 
}: Props) => {
  const [transactionId, setTransactionId] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [copied, setCopied] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [couponInput, setCouponInput] = useState("")
  const [isCouponApplied, setIsCouponApplied] = useState(false)
  const [couponApplication, setCouponApplication] = useState<CouponApplication | null>(null)
  const [isCouponValidating, setIsCouponValidating] = useState(false)

  // Initialize coupon if available in webinar
  useEffect(() => {
    if (webinar.couponCode && webinar.couponEnabled) {
      setCouponInput(webinar.couponCode)
    }
  }, [webinar.couponCode, webinar.couponEnabled])

  const copyToClipboard = () => {
    if (webinar.couponCode) {
      navigator.clipboard.writeText(webinar.couponCode)
      setCopied(true)
      toast.success("Coupon code copied to clipboard")
      setTimeout(() => setCopied(false), 2000)
    }
  }

  const handleApplyCoupon = async () => {
    if (!couponInput.trim()) {
      setErrors({ coupon: "Please enter a coupon code" })
      return
    }

    setIsCouponValidating(true)
    setErrors({})

    try {
      const validation = await validateCouponForUser(
        userId,
        webinar.id,
        couponInput.trim(),
        Number(product.price)
      )

      if (validation.valid && validation.finalPrice !== undefined) {
        const application = await applyCouponCode(
          webinar.id,
          couponInput.trim(),
          Number(product.price)
        )

        if (application) {
          setCouponApplication(application)
          setIsCouponApplied(true)
          toast.success(`Coupon applied! You saved ₹${application.discountAmount}`)
        } else {
          setErrors({ coupon: "Failed to apply coupon" })
        }
      } else {
        setErrors({ coupon: validation.error || "Invalid coupon code" })
      }
    } catch (error) {
      console.error("Error applying coupon:", error)
      setErrors({ coupon: "Failed to validate coupon code" })
    } finally {
      setIsCouponValidating(false)
    }
  }

  const handleRemoveCoupon = () => {
    setCouponApplication(null)
    setIsCouponApplied(false)
    setCouponInput("")
    setErrors({})
    toast.success("Coupon removed")
  }

  const validateTransactionId = (id: string): boolean => {
    // Basic validation for transaction ID
    if (!id.trim()) {
      setErrors({ transactionId: "Transaction ID is required" })
      return false
    }
    
    if (id.length < 8) {
      setErrors({ transactionId: "Transaction ID must be at least 8 characters" })
      return false
    }

    setErrors({})
    return true
  }

  const handleSubmitPayment = async () => {
    if (!validateTransactionId(transactionId)) {
      return
    }

    setIsSubmitting(true)
    try {
      // Use the final price after coupon application
      const finalAmount = couponApplication ? couponApplication.finalPrice : Number(product.price)
      
      const result = await submitPaymentVerification({
        attendeeId: userId,
        webinarId: webinar.id,
        productId: product.id,
        transactionId: transactionId.trim(),
        amount: finalAmount
      })

      if (result.success) {
        toast.success("Payment verification submitted! You'll be notified once it's reviewed.")
        
        // Reset form and close dialog
        setTransactionId("")
        setCouponInput("")
        setCouponApplication(null)
        setIsCouponApplied(false)
        setErrors({})
        onOpenChange?.(false)
      } else {
        toast.error(result.error || "Failed to submit payment verification")
        if (result.error) {
          setErrors({ submit: result.error })
        }
      }
      
    } catch (error) {
      console.error("Error submitting payment:", error)
      toast.error("Failed to submit payment verification. Please try again.")
    } finally {
      setIsSubmitting(false)
    }
  }

  // Calculate prices
  const originalPrice = Number(product.price)
  const finalPrice = couponApplication ? couponApplication.finalPrice : originalPrice
  const discountAmount = couponApplication ? couponApplication.discountAmount : 0

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent className="sm:max-w-lg bg-card text-card-foreground border-border">
        <DialogHeader>
          <DialogTitle className="text-lg font-medium flex items-center gap-2">
            <QrCode className="h-5 w-5" />
            Complete Payment
          </DialogTitle>
          <p className="text-sm text-muted-foreground mt-1">
            Scan the QR code and submit your transaction ID for verification
          </p>
        </DialogHeader>

        <div className="space-y-6">
          {/* Product Details */}
          <div className="bg-muted/50 p-4 rounded-lg">
            <h3 className="font-medium">{product.name}</h3>
            <p className="text-sm text-muted-foreground mt-1">{product.description}</p>
            
            <div className="space-y-2 mt-3">
              <div className="flex justify-between items-center">
                <span className="text-sm">Original Price:</span>
                <span className={`font-semibold ${couponApplication ? 'line-through text-muted-foreground' : ''}`}>
                  ₹{originalPrice}
                </span>
              </div>
              
              {couponApplication && (
                <>
                  <div className="flex justify-between items-center text-green-600">
                    <span className="text-sm">Discount:</span>
                    <span className="font-semibold">-₹{discountAmount}</span>
                  </div>
                  <div className="flex justify-between items-center border-t pt-2">
                    <span className="text-sm font-medium">Final Amount:</span>
                    <span className="font-bold text-lg text-green-600">₹{finalPrice}</span>
                  </div>
                </>
              )}
              
              {!couponApplication && (
                <div className="flex justify-between items-center border-t pt-2">
                  <span className="text-sm font-medium">Amount to Pay:</span>
                  <span className="font-bold text-lg">₹{finalPrice}</span>
                </div>
              )}
            </div>
          </div>

          {/* Coupon Code Section */}
          <div className="space-y-3">
            <Label className="text-sm font-medium flex items-center gap-2">
              <Tag className="h-4 w-4" />
              Have a Coupon Code?
            </Label>
            
            {!isCouponApplied ? (
              <div className="flex gap-2">
                <Input
                  value={couponInput}
                  onChange={(e) => {
                    setCouponInput(e.target.value)
                    if (errors.coupon) {
                      const { coupon, ...restErrors } = errors
                      setErrors(restErrors)
                    }
                  }}
                  placeholder="Enter coupon code"
                  className={`flex-1 ${errors.coupon ? "border-red-500" : ""}`}
                  disabled={isCouponValidating}
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleApplyCoupon}
                  disabled={isCouponValidating || !couponInput.trim()}
                  className="px-6"
                >
                  {isCouponValidating ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Validating...
                    </>
                  ) : (
                    "Apply"
                  )}
                </Button>
              </div>
            ) : (
              <div className="bg-green-50 border border-green-200 rounded-lg p-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CheckCircle className="h-4 w-4 text-green-600" />
                    <span className="text-sm font-medium text-green-800">
                      Coupon "{couponApplication?.appliedCouponCode}" applied
                    </span>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleRemoveCoupon}
                    className="h-auto p-1 text-green-600 hover:text-green-800"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
                <p className="text-xs text-green-600 mt-1">
                  You saved ₹{discountAmount}!
                </p>
              </div>
            )}
            
            {errors.coupon && (
              <p className="text-sm text-red-500">{errors.coupon}</p>
            )}
          </div>

          {/* Webinar Coupon Code Display (if different from applied) */}
          {webinar.couponCode && webinar.couponEnabled && 
           (!isCouponApplied || couponApplication?.appliedCouponCode !== webinar.couponCode) && (
            <div className="bg-primary/5 p-3 rounded-lg border border-primary/20">
              <div className="text-xs text-muted-foreground mb-1">Available Coupon Code:</div>
              <div className="flex items-center gap-2">
                <div className="bg-primary/10 border border-dashed border-primary/50 rounded px-3 py-1.5 text-sm font-mono font-semibold text-primary flex-1">
                  {webinar.couponCode}
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={copyToClipboard}
                  className="px-2"
                >
                  <Copy className={`h-4 w-4 ${copied ? "text-green-500" : ""}`} />
                </Button>
              </div>
            </div>
          )}

          {/* QR Code Section */}
          <div className="text-center space-y-4">
            <Label className="text-base font-medium">Scan QR Code to Pay</Label>
            
            {presenterQrCodeUrl ? (
              <div className="flex justify-center">
                <div className="bg-white p-4 rounded-lg border-2 border-border">
                  <img
                    src={presenterQrCodeUrl}
                    alt="UPI QR Code"
                    className="w-48 h-48 object-contain"
                  />
                </div>
              </div>
            ) : (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>
                  QR code not available. Please contact the presenter.
                </AlertDescription>
              </Alert>
            )}

            <p className="text-xs text-muted-foreground">
              Use any UPI app to scan this QR code and complete the payment
            </p>
          </div>

          {/* Transaction ID Input */}
          <div className="space-y-2">
            <Label htmlFor="transactionId" className="text-sm font-medium">
              Transaction ID <span className="text-red-500">*</span>
            </Label>
            <Input
              id="transactionId"
              value={transactionId}
              onChange={(e) => setTransactionId(e.target.value)}
              placeholder="Enter your UPI transaction ID"
              className={`${errors.transactionId ? "border-red-500" : ""}`}
            />
            {errors.transactionId && (
              <p className="text-sm text-red-500">{errors.transactionId}</p>
            )}
            <p className="text-xs text-muted-foreground">
              Enter the transaction ID from your UPI payment confirmation
            </p>
          </div>

          {/* Instructions */}
          <Alert>
            <CheckCircle className="h-4 w-4" />
            <AlertDescription className="text-sm">
              <strong>Payment Instructions:</strong>
              <br />
              1. Scan the QR code using any UPI app
              <br />
              2. Complete the payment of ₹{finalPrice}
              {couponApplication && (
                <>
                  <br />
                     (Original: ₹{originalPrice}, Discount: ₹{discountAmount})
                </>
              )}
              <br />
              3. Enter the transaction ID above
              <br />
              4. Your payment will be verified within 24 hours
            </AlertDescription>
          </Alert>

          {/* Submit Error Display */}
          {errors.submit && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{errors.submit}</AlertDescription>
            </Alert>
          )}
        </div>

        <DialogFooter className="flex justify-between items-center">
          <Button 
            variant="outline" 
            onClick={() => onOpenChange?.(false)}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button 
            onClick={handleSubmitPayment} 
            disabled={isSubmitting || !presenterQrCodeUrl}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Submitting...
              </>
            ) : (
              "Submit Payment"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export default UpiPaymentDialog