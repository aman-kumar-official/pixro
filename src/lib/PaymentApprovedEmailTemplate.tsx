import * as React from 'react'

interface PaymentApprovedEmailProps {
  attendeeName: string
  webinarTitle: string
  webinarStartTime: string
  transactionId: string
  amount: string
  webinarUrl?: string
}

const PaymentApprovedEmail = ({
  attendeeName,
  webinarTitle,
  webinarStartTime,
  transactionId,
  amount,
  webinarUrl
}: PaymentApprovedEmailProps) => {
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
            color: '#22c55e',
            fontSize: '28px',
            margin: '0'
          }}>Payment Approved ✅</h1>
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
          Great news! Your payment for <strong>{webinarTitle}</strong> has been approved. 
          You now have full access to the webinar content.
        </p>
        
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
        
        {webinarUrl && (
          <div style={{
            textAlign: 'center',
            marginBottom: '30px'
          }}>
            <a href={webinarUrl} style={{
              backgroundColor: '#22c55e',
              color: '#ffffff',
              padding: '12px 24px',
              borderRadius: '6px',
              textDecoration: 'none',
              fontSize: '16px',
              fontWeight: 'bold',
              display: 'inline-block'
            }}>
              Access Webinar
            </a>
          </div>
        )}
        
        <p style={{
          fontSize: '16px',
          lineHeight: '1.5',
          color: '#374151',
          marginBottom: '30px'
        }}>
          Thank you for your payment. We look forward to seeing you at the webinar!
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
          If you have any questions, please don't hesitate to contact support.
        </p>
      </div>
    </div>
  )
}

export default PaymentApprovedEmail