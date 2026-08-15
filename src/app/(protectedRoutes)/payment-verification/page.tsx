import { onAuthenticateUser } from '@/action/auth'
import { redirect } from 'next/navigation'
import React from 'react'
import { PaymentVerificationList } from '@/components/ReusableComponent/PaymentVerification'

const PaymentVerificationPage = async () => {
  const userExist = await onAuthenticateUser()

  if (!userExist.user) {
    redirect('/sign-in')
  }

  return (
    <div className="w-full mx-auto py-8 px-4">
      <div className="max-w-7xl mx-auto">
        <PaymentVerificationList />
      </div>
    </div>
  )
}

export default PaymentVerificationPage