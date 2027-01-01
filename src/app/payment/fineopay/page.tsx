'use client'

import { Suspense, useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { AlertTriangle, CheckCircle2, Loader2, ShieldCheck } from 'lucide-react'
import Brand from '@/components/brand/Brand'
import { clientApi } from '@/lib/client-api'

type State = 'loading' | 'creating' | 'stalled' | 'pending' | 'paid' | 'review' | 'error'
type Payment = { status: string; amount: number; url: string | null; urgent: boolean; mission: string;
  sandbox: boolean; attemptFailed: boolean; verificationPending: boolean }

const COPY: Record<State, { title: string; text: string }> = {
  loading: { title: 'Vérification du paiement', text: 'Un instant, nous retrouvons votre paiement.' },
  creating: { title: 'Préparation du paiement', text: 'Nous préparons votre demande de paiement FineoPay.' },
  stalled: { title: 'Paiement à vérifier', text: 'La création du lien FineoPay n’a pas pu être confirmée. Ne créez pas de second paiement avant vérification.' },
  pending: { title: 'Paiement en attente', text: 'Cette page se met à jour lorsque FineoPay confirme votre règlement.' },
  paid: { title: 'Paiement confirmé', text: 'Votre paiement a été confirmé. Vous pouvez poursuivre la mission.' },
  review: { title: 'Paiement reçu', text: 'AfriOne vérifie ce règlement avant de poursuivre la mission.' },
  error: { title: 'Paiement indisponible', text: 'Consultez le suivi de la mission avant de réessayer.' },
}

function CheckoutStatus() {
  const params = useSearchParams()
  const checkout = params.get('checkout') || params.get('syncRef')
  const explicitMission = params.get('mission')
  const reference = params.get('reference')
  const autoOpen = params.get('open') === '1' && !reference
  const [payment, setPayment] = useState<Payment>()
  const [error, setError] = useState('')
  const [failed, setFailed] = useState(false)
  const mission = payment?.mission || explicitMission

  useEffect(() => {
    if (!checkout) { setError('Référence de paiement manquante.'); return }
    let active = true
    let timer: ReturnType<typeof setTimeout>
    let verifyRef = reference
    const startedAt = Date.now()
    const baseQuery = new URLSearchParams({ checkout })
    async function refresh() {
      try {
        const query = new URLSearchParams(baseQuery)
        if (verifyRef) query.set('reference', verifyRef)
        const response = await clientApi(`/api/payment/fineopay?${query}`, { cache: 'no-store' })
        const result = await response.json() as Payment & { error?: string }
        if (!active) return
        if (!response.ok) throw new Error(result.error || 'Suivi du paiement indisponible.')
        if (result.status === 'creating' && Date.now() - startedAt > 30_000) result.status = 'stalled'
        if (autoOpen && result.status === 'pending' && result.url) {
          window.history.replaceState(null, '', `/payment/fineopay?mission=${encodeURIComponent(result.mission)}&checkout=${encodeURIComponent(checkout!)}`)
          window.location.assign(result.url)
          return
        }
        if (result.status === 'paid' && result.urgent) {
          window.location.replace(`/dispatch/${encodeURIComponent(result.mission)}?paid=fineopay`)
          return
        }
        if (result.attemptFailed) {
          setFailed(true)
          verifyRef = null // the same link remains available; don't repeatedly verify a terminal failure
          window.history.replaceState(null, '', `/payment/fineopay?mission=${encodeURIComponent(result.mission)}&checkout=${encodeURIComponent(checkout!)}`)
        }
        setPayment(result)
        setError('')
        if (['pending', 'creating'].includes(result.status)) timer = setTimeout(refresh, 6000)
      } catch (cause) {
        if (active) {
          setError(cause instanceof Error ? cause.message : 'Le suivi du paiement est indisponible.')
          timer = setTimeout(refresh, 10000)
        }
      }
    }
    void refresh()
    return () => { active = false; clearTimeout(timer) }
  }, [checkout, reference, autoOpen])

  const state: State = error ? 'error' : payment ? ((payment.status in COPY ? payment.status : 'pending') as State) : 'loading'
  const copy = COPY[state]
  const tone = ['paid','review'].includes(state) ? 'ok' : ['error','stalled'].includes(state) ? 'error' : undefined
  const busy = ['loading','creating','pending'].includes(state)
  const back = mission ? `/warroom/${encodeURIComponent(mission)}` : '/dashboard'
  return <main className="pay-shell afrione-gradient">
    <section className="pay-card" aria-labelledby="pay-title">
      <div className="pay-brand"><Brand /></div>
      {payment?.sandbox && <p className="pay-note" role="status">Mode test FineoPay — aucun paiement réel.</p>}
      <div className="pay-icon" data-tone={tone} aria-hidden="true">
        {busy ? <Loader2 size={30} className="pay-spin" /> : tone === 'error' ? <AlertTriangle size={30} /> : <CheckCircle2 size={30} />}
      </div>
      <h1 id="pay-title" className="pay-title">{copy.title}</h1>
      {error ? <p className="pay-error" role="alert">{error}</p> : <p className="pay-text" role="status">
        {payment?.verificationPending && state === 'pending' ? 'Nous vérifions le retour de FineoPay. Ne payez pas une seconde fois.'
          : failed && state === 'pending' ? 'La dernière tentative n’a pas abouti. Vous pouvez rouvrir le lien de paiement.'
          : copy.text}
      </p>}
      {payment && payment.amount > 0 && <p className="pay-amount">{payment.amount.toLocaleString('fr-FR')} <small>FCFA</small></p>}
      {['pending','creating','paid','review'].includes(state) && <p className="pay-note">
        <ShieldCheck size={18} aria-hidden="true" />
        <span>Le règlement est traité par FineoPay et vérifié par AfriOne avant confirmation.</span>
      </p>}
      <div className="pay-actions">
        {state === 'pending' && payment?.url && <a className="pay-btn pay-btn--primary" href={payment.url}>Ouvrir FineoPay</a>}
        <Link className={`pay-btn ${state === 'pending' && payment?.url ? 'pay-btn--ghost' : 'pay-btn--primary'}`} href={back}>Retour à la mission</Link>
      </div>
    </section>
  </main>
}

export default function Page() {
  return <Suspense fallback={<main className="pay-shell afrione-gradient"><section className="pay-card"><p className="pay-text">Chargement du paiement…</p></section></main>}><CheckoutStatus /></Suspense>
}
