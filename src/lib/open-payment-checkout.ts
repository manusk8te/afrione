import { clientApi } from '@/lib/client-api'

export async function openPaymentCheckout(missionId: string, urgent = false) {
  const params = new URLSearchParams({ mission_id: missionId })
  const quoteResponse = await clientApi(`/api/quote?${params}`, { cache: 'no-store' })
  const quote = await quoteResponse.json()
  if (!quoteResponse.ok) throw new Error(quote.error || 'Devis indisponible.')
  if (quote.checkout?.id) {
    // Resume an existing payment independently of the currently chosen provider.
    const provider = quote.checkout.provider === 'fineopay' ? 'fineopay' : 'jeko'
    return `/payment/${provider}?mission=${encodeURIComponent(missionId)}&checkout=${encodeURIComponent(quote.checkout.id)}`
  }
  if (!quote.total || !quote.quote_revision) throw new Error(quote.error || 'Précisez le devis et confirmez les fournitures avant de payer.')
  const response = await clientApi('/api/payment/checkout', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mission_id: missionId, quote_revision: quote.quote_revision, urgent }),
  })
  const result = await response.json()
  if (!response.ok || !result.url) throw new Error(result.error || 'Le paiement est indisponible.')
  if (typeof result.url !== 'string' || !/^\/payment\/(fineopay|jeko)\?/.test(result.url)) throw new Error('Retour de paiement invalide.')
  return result.url as string
}
