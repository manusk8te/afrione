'use client'
import Brand from '@/components/brand/Brand'
import { useState, useEffect, useRef } from 'react'
import { useRouter, useParams } from 'next/navigation'
import { CheckCircle, Loader2, XCircle } from 'lucide-react'
import { clientApi } from '@/lib/client-api'
import { supabase } from '@/lib/supabase'

import { DISPATCH_TIMEOUT_SECONDS } from '@/lib/dispatch-window'

const DISPATCH_TIMEOUT_MS = DISPATCH_TIMEOUT_SECONDS * 1000
// Doit rester aligné sur DISPATCH_GRACE_SECONDS (src/lib/dispatch.ts)
const DISPATCH_GRACE_MS   = 6_000

type State = 'searching' | 'found' | 'failed'

export default function DispatchLoadingPage() {
  const router   = useRouter()
  const rawParams = useParams()
  const missionId = rawParams.missionId as string

  const [state,       setState]       = useState<State>('searching')
  const [attemptNum,  setAttemptNum]  = useState(1)
  const [timeLeft,    setTimeLeft]    = useState(DISPATCH_TIMEOUT_MS)
  const [jeko, setJeko] = useState(false)
  const [syncError, setSyncError] = useState(false)
  const [category,    setCategory]    = useState('')

  const timerRef      = useRef<ReturnType<typeof setTimeout> | null>(null)
  const intervalRef   = useRef<ReturnType<typeof setInterval> | null>(null)
  const attemptNumRef = useRef(attemptNum)
  attemptNumRef.current = attemptNum

  // ── Tick du timer local ───────────────────────────────────────────────────
  const startCountdown = (durationMs: number) => {
    clearInterval(intervalRef.current!)
    clearTimeout(timerRef.current!)

    setTimeLeft(durationMs)
    const start = Date.now()

    intervalRef.current = setInterval(() => {
      const elapsed = Date.now() - start
      setTimeLeft(Math.max(0, durationMs - elapsed))
    }, 200)

    timerRef.current = setTimeout(() => {
      clearInterval(intervalRef.current!)
      advanceDispatch()
    }, durationMs)
  }

  // ── Passer au candidat suivant (timeout côté client) ─────────────────────
  const advanceDispatch = async () => {
    try {
      const res = await clientApi('/api/dispatch/next', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ mission_id: missionId }),
      })
      const data = await res.json()

      if (!data.dispatched) {
        setState('failed')
        return
      }

      // Un artisan est déjà passé — le Realtime va basculer l'écran.
      if (data.already_accepted) return

      // Une tentative est encore dans sa marge de grâce : on redonne quelques
      // secondes au lieu de relancer une fenêtre complète, sinon l'écran
      // affiche « tentative 2 » alors que personne n'a été recontacté.
      if (data.grace) {
        startCountdown(DISPATCH_GRACE_MS)
        return
      }

      setAttemptNum(n => n + 1)
      startCountdown(DISPATCH_TIMEOUT_MS)
    } catch {
      setState('failed')
    }
  }

  // ── Synchroniser le countdown avec l'attempt réelle en DB ────────────────
  const syncWithDB = async () => {
    const { data: attempt } = await supabase
      .from('dispatch_attempts')
      .select('expires_at, attempt_number')
      .eq('mission_id', missionId)
      .is('response', null)
      .order('created_at', { ascending: false })
      .limit(1)
      .single()

    if (!attempt) return

    setAttemptNum(attempt.attempt_number)
    const remaining = new Date(attempt.expires_at).getTime() - Date.now()

    if (remaining > 0) {
      startCountdown(remaining)
    } else {
      advanceDispatch()
    }
  }

  // ── Init : charger mission + lancer Realtime ──────────────────────────────
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('paid') === 'jeko') {
      setJeko(true)
      let active = true
      let pending = false
      let deadline = 0
      let paidChecks = 0
      const refresh = async () => {
        if (pending) return
        pending = true
        try {
          const response = await clientApi('/api/dispatch/next', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ mission_id: missionId }),
          })
          const result = await response.json()
          if (!response.ok || !result.jeko) throw new Error('Suivi indisponible')
          if (!active) return
          setSyncError(false)
          setCategory(result.category)
          deadline = result.expiresAt ? Date.parse(result.expiresAt) : 0
          if (result.assigned) {
            router.replace(`/suivi/${missionId}`)
          } else if (result.status === 'dispatching') {
            paidChecks = 0
            setState('searching')
          } else if (++paidChecks >= 3) {
            setState('failed')
          }
        } catch {
          if (active) setSyncError(true)
        } finally {
          pending = false
        }
      }
      void refresh()
      const poll = setInterval(refresh, 2500)
      const clock = setInterval(() => setTimeLeft(Math.max(0, deadline - Date.now())), 200)
      return () => {
        active = false
        clearInterval(poll)
        clearInterval(clock)
      }
    }

    supabase
      .from('missions')
      .select('status, category, mode')
      .eq('id', missionId)
      .single()
      .then(({ data }) => {
        if (!data) return

        setCategory(data.category || '')

        if (data.status === 'en_route') { setState('found'); return }
        if (data.status === 'cancelled') { setState('failed'); return }

        syncWithDB()
      })

    // Realtime : écoute les changements de statut de la mission
    const channel = supabase
      .channel(`dispatch:${missionId}`)
      .on('postgres_changes', {
        event:  'UPDATE',
        schema: 'public',
        table:  'missions',
        filter: `id=eq.${missionId}`,
      }, (payload) => {
        const newStatus = payload.new?.status
        if (newStatus === 'en_route')  { setState('found');  clearTimers() }
        if (newStatus === 'cancelled') { setState('failed'); clearTimers() }
      })
      .subscribe()

    return () => {
      clearTimers()
      supabase.removeChannel(channel)
    }
  }, [missionId, router])

  const clearTimers = () => {
    clearInterval(intervalRef.current!)
    clearTimeout(timerRef.current!)
  }

  const pct = Math.min(1, timeLeft / DISPATCH_TIMEOUT_MS)

  // ── Redirection après succès ─────────────────────────────────────────────
  useEffect(() => {
    if (state === 'found') {
      const t = setTimeout(() => router.push(`/suivi/${missionId}`), 2500)
      return () => clearTimeout(t)
    }
  }, [state, missionId, router])

  return (
    <main className="pay-shell afrione-gradient">
      <section className="pay-card" aria-live="polite">
        <div className="pay-brand"><Brand /></div>

        {state === 'searching' && <>
          <div className="pay-icon"><Loader2 className="pay-spin" size={28} aria-hidden="true" /></div>
          <h1 className="pay-title">Recherche en cours</h1>
          <p className="pay-text">Nous prévenons les artisans disponibles{category ? ` en ${category.toLowerCase()}` : ''} près de chez vous.</p>
          <div className="search-time"><div style={{ width: `${pct * 100}%` }} /></div>
          <p className="pay-foot">{Math.ceil(timeLeft / 1000)} s restantes{attemptNum > 1 ? `, tentative ${attemptNum}` : ''}</p>
          <p className="pay-note" role="status">{syncError ? 'Connexion interrompue. Le suivi reprend tout seul.' : 'Le premier artisan qualifié qui accepte prend votre mission.'}</p>
        </>}

        {state === 'found' && <>
          <div className="pay-icon" data-tone="ok"><CheckCircle size={30} aria-hidden="true" /></div>
          <h1 className="pay-title">Artisan trouvé</h1>
          <p className="pay-text">Un artisan a accepté votre mission et se met en route. Le suivi s’ouvre dans un instant.</p>
        </>}

        {state === 'failed' && <>
          <div className="pay-icon" data-tone="error"><XCircle size={30} aria-hidden="true" /></div>
          <h1 className="pay-title">Aucun artisan disponible</h1>
          <p className="pay-text">{jeko ? 'Personne n’a accepté pour le moment. Votre paiement reste enregistré sur la mission.' : 'Personne n’a accepté cette demande.'}</p>
          <div className="pay-actions">
            <button type="button" className="pay-btn pay-btn--primary" onClick={() => router.push(jeko ? `/warroom/${missionId}` : '/diagnostics')}>{jeko ? 'Ouvrir ma mission' : 'Revenir à mes diagnostics'}</button>
            <button type="button" className="pay-btn pay-btn--ghost" onClick={() => router.push('/')}>Aller à l’accueil</button>
          </div>
        </>}
      </section>
    </main>
  )
}
