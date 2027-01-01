import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { authenticate } from '@/lib/mission-auth'

export const dynamic = 'force-dynamic'

/** Abonne l'utilisateur connecté, et lui seul : l'identifiant vient du jeton, jamais du corps. */
export async function POST(req: NextRequest) {
  const identity = await authenticate(req)
  if (!identity) return NextResponse.json({ error: 'Connexion requise' }, { status: 401 })

  const { subscription } = await req.json().catch(() => ({}))
  if (typeof subscription?.endpoint !== 'string' || !subscription.endpoint.startsWith('https://')) {
    return NextResponse.json({ error: 'Abonnement invalide' }, { status: 400 })
  }

  const { error } = await supabaseAdmin.from('push_subscriptions')
    .upsert({ user_id: identity.userId, subscription }, { onConflict: 'user_id' })
  if (error) {
    console.error('[push-subscribe]', error.message)
    return NextResponse.json({ error: 'Abonnement impossible' }, { status: 500 })
  }
  return NextResponse.json({ ok: true })
}
