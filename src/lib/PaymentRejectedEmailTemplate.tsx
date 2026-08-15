import * as React from 'react'

interface PaymentRejectedEmailProps {
  attendeeName: string
  webinarTitle: string
  webinarStartTime: string
  transactionId: string
  amount: string
  rejectionReason: string
  supportEmail?: string
}

const PaymentRejectedEmail = ({
  attendeeName,
  webinarTitle,
  webinarStartTime,
  transactionId,
  amount,
  rejectionReason,
  supportEmail = "support@yourwebsite.com"
}: PaymentRejectedEmailProps) => {
  return (
    <div style={{
      fontFamily: 'Arial, sans-serif',
      maxWidth: '600px',
      margin: '0 auto',
      padding: '20px',
      backgroundColor: '#f8f9fa'
    }}>
      <div style={{
        backgroundColor: '#ffffff',
        padding: '40px',
        borderRadius: '8px',
        boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
      }}>
        <div style={{
          textAlign: 'center',
          marginBottom: '30px'
        }}>
          <h1 style={{
            color: '#ef4444',
            fontSize: '28px',
            margin: '0'
          }}>Payment Verification Failed ❌</h1>
        </div>
        
        <p style={{
          fontSize: '16px',
          lineHeight: '1.5',
          color: '#374151',
          marginBottom: '20px'
        }}>
          Hi {attendeeName},
        </p>
        
        <p style={{
          fontSize: '16px',
          lineHeight: '1.5',
          color: '#374151',
          marginBottom: '30px'
        }}>
          Unfortunately, we were unable to verify your payment for <strong>{webinarTitle}</strong>. 
          Please review the details below and contact support if you believe this is an error.
        </p>
        
        <div style={{
          backgroundColor: '#fef2f2',
          padding: '20px',
          borderRadius: '6px',
          marginBottom: '30px',
          border: '1px solid #fecaca'
        }}>
          <h3 style={{
            margin: '0 0 15px 0',
            color: '#dc2626',
            fontSize: '16px'
          }}>Rejection Reason:</h3>
          <p style={{
            margin: '0',
            color: '#7f1d1d',
            fontSize: '14px',
            backgroundColor: '#ffffff',
            padding: '12px',
            borderRadius: '4px'
          }}>
            {rejectionReason}
          </p>
        </div>
        
        <div style={{
          backgroundColor: '#f3f4f6',
          padding: '20px',
          borderRadius: '6px',
          marginBottom: '30px'
        }}>
          <h3 style={{
            margin: '0 0 15px 0',
            color: '#374151',
            fontSize: '16px'
          }}>Payment Details:</h3>
          <p style={{ margin: '5px 0', color: '#6b7280', fontSize: '14px' }}>Transaction ID: <strong>{transactionId}</strong></p>
          <p style={{ margin: '5px 0', color: '#6b7280', fontSize: '14px' }}>Amount: <strong>₹{amount}</strong></p>
          <p style={{ margin: '5px 0', color: '#6b7280', fontSize: '14px' }}>Webinar: <strong>{webinarTitle}</strong></p>
          <p style={{ margin: '5px 0', color: '#6b7280', fontSize: '14px' }}>Date: <strong>{webinarStartTime}</strong></p>
        </div>
        
        <div style={{
          backgroundColor: '#eff6ff',
          padding: '20px',
          borderRadius: '6px',
          marginBottom: '30px',
          border: '1px solid #bfdbfe'
        }}>
          <h3 style={{
            margin: '0 0 15px 0',
            color: '#1d4ed8',
            fontSize: '16px'
          }}>What to do next:</h3>
          <ul style={{
            margin: '0',
            paddingLeft: '20px',
            color: '#1e40af'
          }}>
            <li style={{ marginBottom: '8px' }}>Double-check your transaction ID and payment details</li>
            <li style={{ marginBottom: '8px' }}>Ensure the payment was completed successfully</li>
            <li style={{ marginBottom: '8px' }}>Contact our support team if you believe this is an error</li>
            <li style={{ marginBottom: '8px' }}>You can resubmit your payment with the correct information</li>
          </ul>
        </div>
        
        <div style={{
          textAlign: 'center',
          marginBottom: '30px'
        }}>
          <a href={`mailto:${supportEmail}`} style={{
            backgroundColor: '#2563eb',
            color: '#ffffff',
            padding: '12px 24px',
            borderRadius: '6px',
            textDecoration: 'none',
            fontSize: '16px',
            fontWeight: 'bold',
            display: 'inline-block'
          }}>
            Contact Support
          </a>
        </div>
        
        <p style={{
          fontSize: '16px',
          lineHeight: '1.5',
          color: '#374151',
          marginBottom: '30px'
        }}>
          We apologize for any inconvenience. Our support team is here to help resolve this issue quickly.
        </p>
        
        <hr style={{
          border: 'none',
          borderTop: '1px solid #e5e7eb',
          margin: '30px 0'
        }} />
        
        <p style={{
          fontSize: '12px',
          color: '#9ca3af',
          textAlign: 'center',
          margin: '0'
        }}>
          If you have any questions, please contact us at {supportEmail}
        </p>
      </div>
    </div>
  )
}

export default PaymentRejectedEmail