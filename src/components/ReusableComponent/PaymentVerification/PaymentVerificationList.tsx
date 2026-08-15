"use client"

import React, { useState, useEffect } from "react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { RefreshCw, Search, Filter, AlertCircle, CheckCircle, Clock } from "lucide-react"
import { toast } from "sonner"
import PaymentVerificationCard from "./PaymentVerificationCard"
import { getPendingPaymentVerifications } from "@/action/payment"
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

const PaymentVerificationList = () => {
  const [payments, setPayments] = useState<PaymentVerificationData[]>([])
  const [filteredPayments, setFilteredPayments] = useState<PaymentVerificationData[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [error, setError] = useState<string | null>(null)

  const fetchPayments = async () => {
    setIsLoading(true)
    setError(null)
    
    try {
      const result = await getPendingPaymentVerifications()
      
      if (result.success && result.payments) {
        setPayments(result.payments)
        setFilteredPayments(result.payments)
      } else {
        setError(result.error || "Failed to fetch payment verifications")
        setPayments([])
        setFilteredPayments([])
      }
    } catch (error) {
      console.error("Error fetching payments:", error)
      setError("Failed to fetch payment verifications")
      setPayments([])
      setFilteredPayments([])
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    fetchPayments()
  }, [])

  useEffect(() => {
    let filtered = payments

    // Apply search filter
    if (searchTerm) {
      const term = searchTerm.toLowerCase()
      filtered = filtered.filter(payment => 
        payment.attendee.name.toLowerCase().includes(term) ||
        payment.attendee.email.toLowerCase().includes(term) ||
        payment.webinar.title.toLowerCase().includes(term) ||
        payment.transactionId.toLowerCase().includes(term)
      )
    }

    // Apply status filter
    if (statusFilter !== "all") {
      filtered = filtered.filter(payment => payment.status === statusFilter)
    }

    setFilteredPayments(filtered)
  }, [payments, searchTerm, statusFilter])

  const getStatusStats = () => {
    const stats = {
      total: payments.length,
      pending: payments.filter(p => p.status === "PENDING").length,
      approved: payments.filter(p => p.status === "APPROVED").length,
      rejected: payments.filter(p => p.status === "REJECTED").length,
    }
    return stats
  }

  const stats = getStatusStats()

  const handlePaymentUpdate = () => {
    // Refresh the list after a payment is updated
    fetchPayments()
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <h2 className="text-2xl font-bold">Payment Verifications</h2>
          <Button disabled>
            <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
            Loading...
          </Button>
        </div>
        
        <div className="grid gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-48 bg-muted animate-pulse rounded-lg" />
          ))}
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <h2 className="text-2xl font-bold">Payment Verifications</h2>
          <Button onClick={fetchPayments}>
            <RefreshCw className="w-4 h-4 mr-2" />
            Retry
          </Button>
        </div>
        
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            {error}
          </AlertDescription>
        </Alert>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold">Payment Verifications</h2>
        <Button onClick={fetchPayments}>
          <RefreshCw className="w-4 h-4 mr-2" />
          Refresh
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-card p-4 rounded-lg border">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Total</p>
              <p className="text-2xl font-bold">{stats.total}</p>
            </div>
            <Filter className="w-8 h-8 text-muted-foreground" />
          </div>
        </div>
        
        <div className="bg-card p-4 rounded-lg border">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Pending</p>
              <p className="text-2xl font-bold text-yellow-600">{stats.pending}</p>
            </div>
            <Clock className="w-8 h-8 text-yellow-600" />
          </div>
        </div>
        
        <div className="bg-card p-4 rounded-lg border">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Approved</p>
              <p className="text-2xl font-bold text-green-600">{stats.approved}</p>
            </div>
            <CheckCircle className="w-8 h-8 text-green-600" />
          </div>
        </div>
        
        <div className="bg-card p-4 rounded-lg border">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Rejected</p>
              <p className="text-2xl font-bold text-red-600">{stats.rejected}</p>
            </div>
            <AlertCircle className="w-8 h-8 text-red-600" />
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
          <Input
            placeholder="Search by name, email, webinar, or transaction ID..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
          />
        </div>
        
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-full sm:w-48">
            <SelectValue placeholder="Filter by status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="PENDING">Pending</SelectItem>
            <SelectItem value="APPROVED">Approved</SelectItem>
            <SelectItem value="REJECTED">Rejected</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Results Summary */}
      <div className="flex items-center gap-2">
        <Badge variant="secondary">
          {filteredPayments.length} of {payments.length} payments
        </Badge>
        {searchTerm && (
          <Badge variant="outline">
            Search: "{searchTerm}"
          </Badge>
        )}
        {statusFilter !== "all" && (
          <Badge variant="outline">
            Status: {statusFilter}
          </Badge>
        )}
      </div>

      {/* Payment List */}
      {filteredPayments.length === 0 ? (
        <div className="text-center py-12">
          <AlertCircle className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-semibold mb-2">No payment verifications found</h3>
          <p className="text-muted-foreground">
            {payments.length === 0 
              ? "No payment verifications to review at this time."
              : "No payments match your current filters."
            }
          </p>
        </div>
      ) : (
        <div className="grid gap-6">
          {filteredPayments.map((payment) => (
            <PaymentVerificationCard
              key={payment.id}
              payment={payment}
              onPaymentUpdate={handlePaymentUpdate}
            />
          ))}
        </div>
      )}
    </div>
  )
}

export default PaymentVerificationList