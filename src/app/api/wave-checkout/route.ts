export const dynamic = 'force-dynamic'

/**
 * Wave Business Checkout API
 * ─────────────────────────────────────────────────────────────────────────────
 * Production docs  : https://docs.wave.com/business/checkout
 * Dashboard        : https://business.wave.com
 * Sandbox env      : set WAVE_ENV=sandbox  (base URL changes)
 *
 * ENV VARS required to go live:
 *   WAVE_API_KEY          → Bearer token from Wave Business dashboard
 *   WAVE_WEBHOOK_SECRET   → Secret to verify webhook signatures
 *   NEXT_PUBLIC_APP_URL   → e.g. https://www.afrioneapp.com
 *
 * Current mode: SIMULATION (no API key → returns mock data)
 * ─────────────────────────────────────────────────────────────────────────────
 */


const WAVE_BASE = process.env.WAVE_ENV === 'sandbox'
  ? 'https://api.wave.com/v1'   // Wave uses same base; sandbox via test keys
  : 'https://api.wave.com/v1'

export async function POST() {
  return Response.json({ error: 'Utilisez le paiement en ligne depuis votre mission.' }, { status: 410 })
}

// ── POLL SESSION STATUS ───────────────────────────────────────────────────────
// GET /api/wave-checkout?session_id=xxx
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const sessionId = searchParams.get('session_id')
  const apiKey = process.env.WAVE_API_KEY

  // Sans clé Wave on ne peut rien vérifier : répondre 'complete' revenait à
  // certifier un encaissement qui n'a jamais eu lieu.
  if (!apiKey) {
    return Response.json({
      simulation:      true,
      demo_mode:       true,
      demo_notice:     'MODE DÉMO — statut non vérifiable, aucun paiement réel.',
      checkout_status: 'demo',
    })
  }

  if (!sessionId) {
    return Response.json({ error: 'session_id requis' }, { status: 400 })
  }

  const res = await fetch(`${WAVE_BASE}/checkout/sessions/${sessionId}`, {
    headers: { 'Authorization': `Bearer ${apiKey}` },
  })

  if (!res.ok) return Response.json({ error: 'Not found' }, { status: 404 })
  return Response.json(await res.json())
}
