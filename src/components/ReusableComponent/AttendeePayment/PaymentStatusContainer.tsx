"use client"

import React, { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { RefreshCw } from "lucide-react"
import { toast } from "sonner"
import PaymentStatus from "./PaymentStatus"
import { getAttendeePaymentStatus } from "@/action/payment"

type Props = {
  attendeeId: string
  webinarId: string
  autoRefresh?: boolean
  refreshInterval?: number
}

const PaymentStatusContainer = ({ 
  attendeeId, 
  webinarId, 
  autoRefresh = false,
  refreshInterval = 30000 // 30 seconds
}: Props) => {
  const [paymentStatus, setPaymentStatus] = useState<any>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchPaymentStatus = async () => {
    try {
      setIsLoading(true)
      setError(null)

      const result = await getAttendeePaymentStatus(attendeeId, webinarId)
      
      if (result.success) {
        setPaymentStatus(result.paymentStatus)
      } else {
        setError(result.error || "Failed to fetch payment status")
        toast.error(result.error || "Failed to fetch payment status")
      }
    } catch (error) {
      console.error("Error fetching payment status:", error)
      setError("Failed to fetch payment status")
      toast.error("Failed to fetch payment status")
    } finally {
      setIsLoading(false)
    }
  }

  const handleRefresh = () => {
    fetchPaymentStatus()
    toast.success("Payment status refreshed")
  }

  useEffect(() => {
    fetchPaymentStatus()
  }, [attendeeId, webinarId])

  useEffect(() => {
    if (autoRefresh && paymentStatus?.status === 'PENDING') {
      const interval = setInterval(fetchPaymentStatus, refreshInterval)
      return () => clearInterval(interval)
    }
  }, [autoRefresh, refreshInterval, paymentStatus?.status])

  if (error && !isLoading) {
    return (
      <div className="w-full max-w-4xl mx-auto p-6">
        <div className="text-center space-y-4">
          <p className="text-red-600">Error loading payment status: {error}</p>
          <Button onClick={handleRefresh} variant="outline">
            <RefreshCw className="w-4 h-4 mr-2" />
            Try Again
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="w-full max-w-4xl mx-auto p-6">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold">Payment Status</h1>
        <Button onClick={handleRefresh} variant="outline" disabled={isLoading}>
          <RefreshCw className={`w-4 h-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>
      
      <PaymentStatus
        paymentStatus={paymentStatus}
        attendeeId={attendeeId}
        webinarId={webinarId}
        isLoading={isLoading}
        onRefresh={handleRefresh}
      />
    </div>
  )
}

export default PaymentStatusContainer