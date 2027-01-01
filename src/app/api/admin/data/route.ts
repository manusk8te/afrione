import { sendPushToUser } from '@/lib/push'
import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { requireAdmin } from '@/lib/admin-auth'

export const dynamic = 'force-dynamic'

// Only sign object keys belonging to this artisan, including legacy URLs.
async function signedKycDocument(value: unknown, artisanId: string, field: 'cni_front' | 'cni_back' | 'diplome'): Promise<string | null> {
  if (typeof value !== 'string' || !value) return null
  let path = value
  if (value.startsWith('http')) {
    try {
      const url = new URL(value)
      const base = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!)
      const prefix = '/storage/v1/object/public/kyc-documents/'
      if (url.origin !== base.origin || !url.pathname.startsWith(prefix)) return null
      path = decodeURIComponent(url.pathname.slice(prefix.length))
    } catch { return null }
  }
  if (!path.startsWith(`kyc/${artisanId}/`) || path.split('/').length !== 3 || !/^[a-zA-Z0-9_.-]+$/.test(path.split('/')[2]) || path.includes('..') || !path.split('/')[2].startsWith(field + '.')) return null
  const { data, error } = await supabaseAdmin.storage.from('kyc-documents').createSignedUrl(path, 600)
  return error ? null : data?.signedUrl ?? null
}



// GET /api/admin/data?type=kyc|artisans|missions|transactions
export async function GET(req: NextRequest) {
  const access=await requireAdmin(req);if(!access.ok)return access.res
  const type = req.nextUrl.searchParams.get('type')

  if (type === 'kyc' || type === 'artisans') {
    const { data, error } = await supabaseAdmin
      .from('artisan_pros')
      .select('id, metier, kyc_status, created_at, is_available, users!artisan_pros_user_id_fkey(name, email, avatar_url), kyc_security(id, submitted_at, cni_front_url, cni_back_url, diploma_urls, status, reviewed_at)')
      .order('created_at', { ascending: false })
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    const privateData = await Promise.all((data || []).map(async (artisan: any) => ({
      ...artisan,
      kyc_security: await Promise.all((artisan.kyc_security || []).map(async (doc: any) => ({
        ...doc,
        cni_front_url: await signedKycDocument(doc.cni_front_url, artisan.id, 'cni_front'),
        cni_back_url: await signedKycDocument(doc.cni_back_url, artisan.id, 'cni_back'),
        diploma_urls: (await Promise.all((doc.diploma_urls || []).map((value: unknown) => signedKycDocument(value, artisan.id, 'diplome')))).filter(Boolean),
      }))),
    })))
    return NextResponse.json(privateData, { headers: { 'Cache-Control': 'private, no-store' } })
  }

  if (type === 'missions') {
    const { data, error } = await supabaseAdmin
      .from('missions')
      .select('*, users!missions_client_id_fkey(name), artisan_pros(id, metier, users!artisan_pros_user_id_fkey(name))')
      .order('created_at', { ascending: false })
      .limit(20)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json(data)
  }

  if (type === 'transactions') {
    const { data, error } = await supabaseAdmin
      .from('transactions')
      .select('id, amount, platform_fee, artisan_amount, status, payment_method, wave_transaction_id, created_at, released_at, mission_id, missions(id, category, quartier, client_id, users!missions_client_id_fkey(name, email))')
      .order('created_at', { ascending: false })
      .limit(50)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json(data || [])
  }

  if (type === 'users') {
    const { data, error } = await supabaseAdmin
      .from('users')
      .select('id, name, email, phone, role, is_active, created_at, avatar_url, artisan_pros(id, metier, kyc_status)')
      .order('created_at', { ascending: false })
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json(data || [])
  }

  if (type === 'stats') {
    const [{ count: missionCount }, { count: artisanCount }, { data: txData }, { count: litigeCount }] = await Promise.all([
      supabaseAdmin.from('missions').select('*', { count: 'exact', head: true }),
      supabaseAdmin.from('artisan_pros').select('*', { count: 'exact', head: true }).eq('kyc_status', 'approved'),
      supabaseAdmin.from('transactions').select('amount').eq('status', 'released'),
      supabaseAdmin.from('missions').select('*', { count: 'exact', head: true }).eq('status', 'disputed'),
    ])
    const revenue = (txData || []).reduce((s: number, t: any) => s + (t.amount || 0), 0)
    return NextResponse.json({ missions: missionCount, artisans: artisanCount, revenue, litiges: litigeCount })
  }

  if (type === 'prices') {
    const { data, error } = await supabaseAdmin
      .from('price_materials')
      .select('*')
      .order('category').order('tier').order('name')
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json(data)
  }

  if (type === 'litiges') {
    const { data, error } = await supabaseAdmin
      .from('missions')
      .select('*, users!missions_client_id_fkey(name, avatar_url), artisan_pros(id, metier, users!artisan_pros_user_id_fkey(name))')
      .eq('status', 'disputed')
      .order('updated_at', { ascending: false })
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json(data)
  }

  if (type === 'entreprises') {
    const { data, error } = await supabaseAdmin
      .from('entreprises')
      .select('*, users!entreprises_owner_id_fkey(name, email, avatar_url), artisan_pros(id, metier, kyc_status, users!artisan_pros_user_id_fkey(name, avatar_url))')
      .order('created_at', { ascending: false })
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json(data || [])
  }

  return NextResponse.json({ error: 'type requis: kyc | artisans | missions | transactions | stats | litiges | entreprises' }, { status: 400 })
}

/** Prévient l'artisan (notification push si activée). Sans effet bloquant. */
async function notifyArtisan(artisanId: string, title: string, body: string) {
  try {
    const { data } = await supabaseAdmin.from('artisan_pros').select('user_id').eq('id', artisanId).maybeSingle()
    if (data?.user_id) await sendPushToUser(data.user_id, { title, body, url: '/artisan-space/dashboard' })
  } catch { /* la notification est un plus : le statut reste visible dans l'application */ }
}

// POST /api/admin/data  { action, artisanId, kycId?, favor? }
export async function POST(req: NextRequest) {
  const access=await requireAdmin(req);if(!access.ok)return access.res
  const body = await req.json()
  const { action, artisanId, kycId, missionId, favor, adminId } = body

  if (action === 'approve_kyc') {
    if (!kycId || !artisanId) return NextResponse.json({ error: 'Dossier KYC obligatoire.' }, { status: 400 })
    const { data: doc, error: readError } = await supabaseAdmin.from('kyc_security').select('cni_front_url,cni_back_url').eq('id', kycId).eq('artisan_id', artisanId).maybeSingle()
    if (readError || !doc) return NextResponse.json({ error: 'Dossier KYC indisponible.' }, { status: 404 })
    const [front, back] = await Promise.all([signedKycDocument(doc.cni_front_url, artisanId, 'cni_front'), signedKycDocument(doc.cni_back_url, artisanId, 'cni_back')])
    if (!front || !back) return NextResponse.json({ error: 'Vérifiez les deux pièces d’identité avant validation.' }, { status: 409 })
    const { error: updateError } = await supabaseAdmin.from('kyc_security').update({ status: 'approved', reviewed_at: new Date().toISOString(), rejection_reason: null }).eq('id', kycId).eq('artisan_id', artisanId)
    if (updateError) return NextResponse.json({ error: 'Validation du dossier impossible.' }, { status: 503 })
    const { error: artisanError } = await supabaseAdmin.from('artisan_pros').update({ kyc_status: 'approved', is_available: true }).eq('id', artisanId)
    if (artisanError) return NextResponse.json({ error: 'Activation du profil non confirmée.' }, { status: 503 })
    await notifyArtisan(artisanId, 'Identité vérifiée', 'Vous êtes visible dans l’annuaire et vous pouvez recevoir des demandes.')
    return NextResponse.json({ ok: true })
  }

  if (action === 'reject_kyc') {
    const reason = String(body.reason || '').trim().slice(0, 300)
    if (reason.length < 3) return NextResponse.json({ error: 'Indiquez le motif du refus : l’artisan le verra.' }, { status: 400 })
    if (kycId) await supabaseAdmin.from('kyc_security').update({ status: 'rejected', reviewed_at: new Date().toISOString(), rejection_reason: reason }).eq('id', kycId)
    await supabaseAdmin.from('artisan_pros').update({ kyc_status: 'rejected', is_available: false }).eq('id', artisanId)
    await notifyArtisan(artisanId, 'Documents à renvoyer', reason)
    return NextResponse.json({ ok: true })
  }

  if (action === 'revoke_kyc') {
    await supabaseAdmin.from('artisan_pros').update({ kyc_status: 'pending', is_available: false }).eq('id', artisanId)
    return NextResponse.json({ ok: true })
  }

  if (action === 'update_price') {
    const { id, price_market, price_min, price_max } = body
    const { error } = await supabaseAdmin
      .from('price_materials')
      .update({ price_market, price_min, price_max })
      .eq('id', id)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ ok: true })
  }

  if (action === 'approve_entreprise') {
    const { entrepriseId } = body
    await supabaseAdmin.from('entreprises').update({ kyc_status: 'approved', is_active: true }).eq('id', entrepriseId)
    return NextResponse.json({ ok: true })
  }

  if (action === 'reject_entreprise') {
    const { entrepriseId } = body
    await supabaseAdmin.from('entreprises').update({ kyc_status: 'rejected', is_active: false }).eq('id', entrepriseId)
    return NextResponse.json({ ok: true })
  }

  if (action === 'set_role') {
    const { userId, role } = body
    if (!['client', 'artisan', 'admin', 'entreprise_admin'].includes(role)) {
      return NextResponse.json({ error: 'role invalide' }, { status: 400 })
    }
    const { error } = await supabaseAdmin.from('users').update({ role }).eq('id', userId)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ ok: true })
  }

  if (action === 'toggle_artisan') {
    const { data: current } = await supabaseAdmin.from('artisan_pros').select('is_available').eq('id', artisanId).single()
    await supabaseAdmin.from('artisan_pros').update({ is_available: !current?.is_available }).eq('id', artisanId)
    return NextResponse.json({ ok: true })
  }

  if (action === 'revert_litige') return NextResponse.json({error:'Un litige ne se ferme pas sans décision motivée.'},{status:409})
  if (action === 'close_litige') {
    const {data,error}=await supabaseAdmin.rpc('mission_workflow_action',{mid:missionId,actor:access.userId,operation:'resolve_dispute',payload:{resolution:favor==='artisan'?'release':'refund',reason:body.reason}})
    if(error)return NextResponse.json({error:error.message},{status:409})
    return NextResponse.json({ok:true,mission:data,note:'Décision enregistrée ; tout mouvement financier réel nécessite une confirmation du prestataire de paiement.'})
  }

  return NextResponse.json({ error: 'action inconnue' }, { status: 400 })
}
