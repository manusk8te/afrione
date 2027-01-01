import { z } from 'zod'
import { compatibleCheckout, fineoCheckoutFields, reconcileFineoPayment } from '@/lib/fineopay-checkout'
import { fineoReference, fineoSettings } from '@/lib/fineopay-protocol'
import { supabaseAdmin } from '@/lib/supabase'

const input = z.object({ syncRef: z.string().uuid(), reference: z.string().regex(fineoReference) })

export async function POST(req: Request) {
  const settings = fineoSettings()
  if (!settings) return new Response(null, { status: 503 })
  const parsed = input.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return new Response(null, { status: 400 })
  const { data: checkout, error } = await supabaseAdmin.from('jeko_checkouts')
    .select(fineoCheckoutFields).eq('provider', 'fineopay').eq('id', parsed.data.syncRef).maybeSingle()
  if (error) return new Response(null, { status: 503 })
  if (!checkout || !compatibleCheckout(checkout, settings)) return new Response(null, { status: 200 })
  try {
    // No unsigned callback claim (including status or amount) is ever accepted as proof.
    await reconcileFineoPayment(checkout, parsed.data.reference, settings)
    return new Response(null, { status: 200 })
  } catch {
    console.error('[fineopay] Callback requires verification', checkout.id)
    return new Response(null, { status: 503 })
  }
}
