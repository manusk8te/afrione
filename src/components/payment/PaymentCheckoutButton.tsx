'use client'

import { useState } from 'react'
import { openPaymentCheckout } from '@/lib/open-payment-checkout'

export default function PaymentCheckoutButton({ missionId, provider, sandbox = false }: {
  missionId: string; provider?: 'jeko' | 'fineopay'; sandbox?: boolean
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const brand = provider === 'fineopay' ? 'FineoPay' : provider === 'jeko' ? 'Jèko' : null

  async function openCheckout() {
    setBusy(true)
    setError('')
    try { window.location.assign(await openPaymentCheckout(missionId)) }
    catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Le paiement est indisponible.')
      setBusy(false)
    }
  }

  return <>
    <button type="button" className="btn-primary afrione-action" disabled={busy} onClick={openCheckout}>
      {busy ? 'Ouverture du paiement…' : brand ? `Payer avec ${brand}${sandbox ? ' (test)' : ''}` : 'Payer en ligne'}
    </button>
    {error && <p role="alert">{error}</p>}
  </>
}
