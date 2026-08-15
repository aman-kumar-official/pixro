import { onAuthenticateUser } from '@/action/auth'
import { getQrCodeUrl } from '@/action/upi-qr'
import { redirect } from 'next/navigation'
import React from 'react'
import UpiQrSettings from '@/components/ReusableComponent/UpiQr/UpiQrSettings'

const UpiSettingsPage = async () => {
  const userExist = await onAuthenticateUser()

  if (!userExist.user) {
    redirect('/sign-in')
  }

  // Get current QR code URL
  const qrCodeResult = await getQrCodeUrl()
  const currentQrCodeUrl = qrCodeResult.success ? qrCodeResult.qrCodeUrl : null

  return (
    <div className="w-full mx-auto py-8 px-4">
      <h1 className="text-2xl font-bold mb-6">Payment Settings</h1>
      
      <div className="max-w-2xl">
        <UpiQrSettings initialQrCodeUrl={currentQrCodeUrl} />
      </div>
    </div>
  )
}

export default UpiSettingsPage
