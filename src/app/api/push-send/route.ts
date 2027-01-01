import { NextRequest, NextResponse } from 'next/server'
import { resolveMissionViewer } from '@/lib/mission-auth'
import { sendPushToUser } from '@/lib/push'

export const dynamic = 'force-dynamic'

/**
 * Prévient l'autre participant d'une mission. Le destinataire, le titre et le
 * lien sont décidés ici : sans cela, n'importe qui pourrait envoyer une
 * notification AfriOne au contenu et au lien de son choix.
 */
export async function POST(req: NextRequest) {
  const { mission_id, text } = await req.json().catch(() => ({}))
  if (typeof text !== 'string' || !text.trim()) return NextResponse.json({ error: 'Message requis' }, { status: 400 })

  const access = await resolveMissionViewer(req, mission_id)
  if (!access.ok) return access.res

  const { userId, mission } = access.viewer
  const recipient = userId === mission.client_id ? mission.artisan_user_id
    : userId === mission.artisan_user_id ? mission.client_id : null
  if (!recipient) return NextResponse.json({ error: 'Réservé aux participants de la mission' }, { status: 403 })

  const body = text.trim()
  const result = await sendPushToUser(recipient, {
    title: 'AfriOne — Nouveau message',
    body: body.length > 60 ? body.slice(0, 60) + '…' : body,
    url: `/warroom/${mission.id}`,
  })
  return NextResponse.json({ ok: result.sent, reason: result.reason })
}
