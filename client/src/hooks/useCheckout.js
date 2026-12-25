import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import api from '../api/axios'
import { useAuth } from '../context/AuthContext'

let checkoutScriptPromise
function loadCheckoutScript() {
  if (window.Razorpay) return Promise.resolve()
  if (!checkoutScriptPromise) checkoutScriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://checkout.razorpay.com/v1/checkout.js'
    script.async = true
    script.onload = () => resolve()
    script.onerror = () => { checkoutScriptPromise = null; reject(new Error('Could not load Razorpay Checkout. Check your connection and try again.')) }
    document.body.appendChild(script)
  })
  return checkoutScriptPromise
}

export default function useCheckout(itemType, itemId) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const checkout = async () => {
    if (!user) { navigate('/login', { state: { from: { pathname: location.pathname, search: location.search } } }); return }
    if (!['course', 'testSeries', 'pass'].includes(itemType) || !itemId) { setMessage('This item cannot be purchased right now.'); return }
    setBusy(true); setMessage('')
    try {
      await loadCheckoutScript()
      const { data } = await api.post('/payments/create-order', { itemType, itemId })
      if (!data.keyId || !data.orderId) throw new Error('Payment details were incomplete. Please try again.')
      let settled = false
      const options = {
        key: data.keyId, amount: data.amount, currency: data.currency || 'INR', order_id: data.orderId,
        name: 'SkillSpace', description: 'SkillSpace learning access', prefill: { name: user.name || '', email: user.email || '' },
        handler: async (response) => {
          try {
            await api.post('/payments/verify', { razorpay_order_id: response.razorpay_order_id, razorpay_payment_id: response.razorpay_payment_id, razorpay_signature: response.razorpay_signature })
            settled = true
            navigate('/my-learning', { replace: true, state: { message: 'Payment successful. Your access is ready.' } })
          } catch (error) { settled = true; setMessage(error.response?.data?.message || 'Payment was received but verification failed. Contact support before paying again.') }
          finally { setBusy(false) }
        },
        modal: { ondismiss: () => { if (!settled) { setMessage('Checkout was closed. No payment was completed.'); setBusy(false) } } },
        'retry': { enabled: true },
        theme: { color: '#2563eb' }
      }
      const instance = new window.Razorpay(options)
      instance.on('payment.failed', (event) => { settled = true; setMessage(event.error?.description || 'Payment failed. Please try again.'); setBusy(false) })
      instance.open()
    } catch (error) { setMessage(error.response?.data?.message || error.message || 'Could not start checkout. Please try again.'); setBusy(false) }
  }
  return { checkout, busy, message, setMessage }
}
