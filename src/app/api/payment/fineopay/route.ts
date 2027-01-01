import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { findAllCandidates } from '@/lib/dispatch'
import { checkoutUrl, compatibleCheckout, fineoCheckoutFields, fineoRequest, reconcileFineoPayment, type FineoCheckout } from '@/lib/fineopay-checkout'
import { fineoPaymentLink, fineoPaymentTitle, fineoReference, fineoSettings } from '@/lib/fineopay-protocol'
import { resolveMissionViewer } from '@/lib/mission-auth'
import { selectedPaymentProvider } from '@/lib/payment-provider'
import { supabaseAdmin } from '@/lib/supabase'

export const dynamic = 'force-dynamic'
const input = z.object({ mission_id: z.string().uuid(), quote_revision: z.string().regex(/^[a-f0-9]{32}$/), urgent: z.boolean().optional() })
const validId = z.string().uuid()
const reply = (error: string, status: number) => NextResponse.json({ error }, { status })

export async function POST(req: NextRequest) {
  const parsed = input.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return reply('Devis ou mission invalide.', 400)
  const settings = fineoSettings()
  if (!settings || selectedPaymentProvider() !== 'fineopay') return reply('Le paiement FineoPay est temporairement indisponible.', 503)

  const { mission_id, quote_revision, urgent } = parsed.data
  const access = await resolveMissionViewer(req, mission_id)
  if (!access.ok) return access.res
  if (access.viewer.mission.client_id !== access.viewer.userId) return reply('Accès réservé au client.', 403)
  if (access.viewer.mission.is_test !== (settings.mode === 'sandbox')) return reply('Environnement de paiement incompatible avec la mission.', 409)

  if (urgent && ['diagnostic', 'matching'].includes(access.viewer.mission.status)) {
    try {
      if (!(await findAllCandidates(mission_id)).length) return reply('Aucun artisan disponible en Urgent pour ce métier. Essayez le mode Standard.', 409)
    } catch { return reply('La disponibilité des artisans est momentanément impossible à vérifier.', 503) }
  }

  const { data, error } = await supabaseAdmin.rpc('reserve_fineopay_link', {
    mid: mission_id, actor: access.viewer.userId, business: settings.businessCode,
    environment: settings.mode, revision: quote_revision, urgent: urgent === true,
  })
  if (error || !data) {
    if (/mission_not_payable|quote_changed/.test(error?.message ?? '')) {
      return reply('Vérifiez et confirmez le devis avant de payer. Minimum FineoPay : 200 FCFA.', 409)
    }
    return reply('Le paiement est temporairement indisponible.', 503)
  }
  // Existing Jèko payment links must be resumed, not replaced with a second charge.
  if (data.provider === 'jeko') return NextResponse.json({ url: `/payment/jeko?mission=${mission_id}&checkout=${data.id}` })
  const checkout: FineoCheckout = data
  const returnPath = `/payment/fineopay?mission=${mission_id}&checkout=${checkout.id}`
  if (!compatibleCheckout(checkout, settings)) return reply('Le paiement existant doit être vérifié avant de réessayer.', 409)
  if (!data.created) return NextResponse.json({ url: returnPath })

  try {
    const response = await fineoRequest(settings, '/checkout-link', {
      title: fineoPaymentTitle(checkout.id),
      amount: checkout.amount, // FineoPay expects FCFA, not centimes.
      syncRef: checkout.id,
      callbackUrl: `${settings.appUrl}/api/payment/fineopay/callback`,
      redirectUrl: `${settings.appUrl}/payment/fineopay`,
      autoRedirect: true,
    })
    if (!response.ok) {
      // Only a definitive rejection can release the reservation. Timeouts/5xx are ambiguous.
      if ([400, 401, 403, 404, 422].includes(response.status)) {
        const { error: saveError } = await supabaseAdmin.from('jeko_checkouts').update({ status: 'error' })
          .eq('id', checkout.id).eq('provider', 'fineopay').eq('status', 'creating')
        if (saveError) console.error('[fineopay] Checkout rejection not persisted', checkout.id)
      }
      console.error('[fineopay] Checkout creation rejected', checkout.id, response.status)
      return reply('Impossible d’ouvrir FineoPay. Consultez le suivi avant de réessayer.', 502)
    }
    const url = fineoPaymentLink(await response.json(), settings)
    const { data: saved, error: saveError } = await supabaseAdmin.from('jeko_checkouts')
      .update({ status: 'pending', redirect_url: url }).eq('id', checkout.id).eq('provider', 'fineopay')
      .eq('status', 'creating').select('id').maybeSingle()
    if (saveError) throw saveError
    return NextResponse.json({ url: saved ? `${returnPath}&open=1` : returnPath })
  } catch {
    console.error('[fineopay] Checkout creation uncertain', checkout.id)
    return reply('Création du paiement à vérifier. Revenez au suivi de la mission.', 502)
  }
}

export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get('checkout')
  const reference = req.nextUrl.searchParams.get('reference')
  if (!validId.safeParse(id).success || (reference !== null && !fineoReference.test(reference))) return reply('Référence de paiement invalide.', 400)
  const { data, error } = await supabaseAdmin.from('jeko_checkouts').select(fineoCheckoutFields)
    .eq('provider', 'fineopay').eq('id', id).maybeSingle()
  if (error) return reply('Suivi du paiement indisponible.', 503)
  if (!data) return reply('Paiement introuvable.', 404)
  const checkout: FineoCheckout = data
  const access = await resolveMissionViewer(req, checkout.mission_id)
  if (!access.ok) return access.res
  if (access.viewer.mission.client_id !== access.viewer.userId) return reply('Accès réservé au client.', 403)
  const settings = fineoSettings()
  let status = checkout.status
  let attemptFailed = false
  let verificationPending = false
  if (reference && settings && compatibleCheckout(checkout, settings)) {
    try {
      const result = await reconcileFineoPayment(checkout, reference, settings)
      status = result.status
      attemptFailed = result.attemptFailed
    } catch {
      verificationPending = true
    }
  } else if (reference && status !== 'paid' && status !== 'review') {
    verificationPending = true
  }
  return NextResponse.json({
    status, amount: checkout.amount, urgent: checkout.urgent_before_matching, mission: checkout.mission_id,
    sandbox: checkout.provider_environment === 'sandbox', attemptFailed, verificationPending,
    // Don't offer a fresh payment while a return reference is being verified.
    url: !verificationPending && (!reference || attemptFailed) && status === 'pending' ? checkoutUrl(checkout, settings) : null,
  }, { headers: { 'Cache-Control': 'private, no-store' } })
}
