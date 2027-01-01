import 'server-only'
import { fineoApiBase, fineoCheckoutUrl, verifyFineoTransaction, type FineoSettings } from './fineopay-protocol'
import { supabaseAdmin } from '@/lib/supabase'
import { startPaidUrgentDispatch } from '@/lib/dispatch'

export type FineoCheckout = {
  id: string; mission_id: string; status: string; amount: number
  provider_account: string; provider_environment: string; redirect_url: string | null
  urgent_before_matching: boolean
}

export const fineoCheckoutFields = 'id,mission_id,status,amount,provider_account,provider_environment,redirect_url,urgent_before_matching'

export function compatibleCheckout(checkout: FineoCheckout, settings: FineoSettings) {
  return checkout.provider_account === settings.businessCode && checkout.provider_environment === settings.mode
}

export async function fineoRequest(settings: FineoSettings, path: string, body?: object) {
  return fetch(`${fineoApiBase(settings.mode)}${path}`, {
    method: body ? 'POST' : 'GET',
    headers: {
      businessCode: settings.businessCode,
      apiKey: settings.apiKey,
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(10_000),
  })
}

export function checkoutUrl(checkout: FineoCheckout, settings: FineoSettings | null) {
  if (!settings || checkout.status !== 'pending' || !compatibleCheckout(checkout, settings)) return null
  try { return fineoCheckoutUrl(checkout.redirect_url, settings).href } catch { return null }
}

export async function reconcileFineoPayment(checkout: FineoCheckout, reference: string, settings: FineoSettings) {
  if (!compatibleCheckout(checkout, settings)) throw new Error('FineoPay account or environment mismatch')
  const response = await fineoRequest(settings, `/transactions/${encodeURIComponent(reference)}`)
  if (!response.ok) throw new Error('FineoPay transaction verification unavailable')
  const verified = verifyFineoTransaction(await response.json(), {
    reference, syncRef: checkout.id, amount: checkout.amount,
  })
  // A failed attempt does not invalidate a possibly reusable payment link.
  if (verified !== 'success') return { status: checkout.status, attemptFailed: verified === 'failed' }
  const { data: status, error } = await supabaseAdmin.rpc('confirm_fineopay_checkout', {
    checkout_id: checkout.id, business: settings.businessCode, mode: settings.mode, ref: reference, verified_amount: checkout.amount,
  })
  if (error || !status) throw new Error('FineoPay confirmation unavailable')
  if (status === 'paid' && checkout.urgent_before_matching) {
    const { data: mission, error: missionError } = await supabaseAdmin.from('missions')
      .select('status,category').eq('id', checkout.mission_id).single()
    if (missionError) throw missionError
    if (mission.status === 'payment') await startPaidUrgentDispatch(checkout.mission_id, mission.category)
  }
  return { status: status as string, attemptFailed: false }
}
