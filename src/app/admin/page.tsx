'use client'
import { Building2 as UiBuilding2, Circle as UiCircle, Clapperboard as UiClapperboard, ClipboardList as UiClipboardList, CreditCard as UiCreditCard, FileText as UiFileText, Scale as UiScale, Search as UiSearch, ShieldCheck as UiShieldCheck, Wallet as UiWallet, Wrench as UiWrench, Zap as UiZap } from 'lucide-react'
import {clientApi} from '@/lib/client-api'
import { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { TrendingUp, Users, CheckCircle, AlertCircle, DollarSign, Activity, Shield, X, Bell, RotateCcw, MessageSquare, ExternalLink, ShieldCheck, UserX, UserCheck } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { metierDisplay } from '@/lib/metier'
import toast from 'react-hot-toast'
import AdminSidebar from '@/components/admin/AdminSidebar'

const NEU_SHADOW = 'var(--ui-shadow-card)'
const NEU_SMALL  = 'var(--ui-shadow-soft)'

const STATUS_COLORS: Record<string, string> = {
  en_cours:    'text-green-600 bg-green-100',
  completed:   'text-green-600 bg-green-100',
  disputed:    'text-red-600 bg-red-100',
  payment:     'text-yellow-600 bg-yellow-100',
  matching:    'text-blue-600 bg-blue-100',
  diagnostic:  'text-purple-600 bg-purple-100',
  cancelled:   'text-gray-500 bg-gray-100',
}


export default function AdminDashboard() {
  const router = useRouter()
  const [tab, setTab]           = useState('overview')
  const [loading, setLoading]   = useState(true)
  const [adminName, setAdminName] = useState('Admin')
  const [adminId, setAdminId]   = useState<string | null>(null)
  const [actionMsg, setActionMsg] = useState('')
  const [scraping, setScraping]   = useState(false)

  // Stats
  const [stats, setStats] = useState({ missions: 0, artisans: 0, revenue: 0 })

  // Data
  const [missions, setMissions]         = useState<any[]>([])
  const [artisans, setArtisans]         = useState<any[]>([])
  const [kycAll, setKycAll]             = useState<any[]>([])
  const [kycFilter, setKycFilter]       = useState<'pending'|'approved'|'rejected'>('pending')
  const [transactions, setTransactions] = useState<any[]>([])

  // Users
  const [users, setUsers] = useState<any[]>([])
  const [usersFilter, setUsersFilter] = useState<'all'|'client'|'artisan'|'admin'>('all')

  // Entreprises
  const [entreprises, setEntreprises]           = useState<any[]>([])
  const [entreprisesFilter, setEntreprisesFilter] = useState<'all'|'pending'|'approved'|'rejected'>('all')
  const [selectedEntreprise, setSelectedEntreprise] = useState<any>(null)

  // Questionnaires
  const [questionnaires, setQuestionnaires]         = useState<any[]>([])
  const [questionnaireFilter, setQuestionnaireFilter] = useState<'pending'|'approved'|'rejected'>('pending')
  const [expandedQuestionnaire, setExpandedQuestionnaire] = useState<string | null>(null)
  const [rejectNoteMap, setRejectNoteMap]           = useState<Record<string, string>>({})
  const [questActing, setQuestActing]               = useState<string | null>(null)

  // Litiges
  const [litiges, setLitiges]               = useState<any[]>([])
  const [selectedLitige, setSelectedLitige] = useState<any>(null)
  const [litigeMessages, setLitigeMessages] = useState<any[]>([])
  const [litigeNotif, setLitigeNotif]       = useState(false)
  const [actingLitige, setActingLitige]     = useState(false)

  // Cas C
  const [casCReports, setCasCReports] = useState<any[]>([])

  const flash = (msg: string) => { setActionMsg(msg); setTimeout(() => setActionMsg(''), 4000) }

  const triggerScrape = async () => {
    setScraping(true)
    try {
      const res = await clientApi('/api/admin/scrape-prices', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({}) })
      const d = await res.json()
      flash(d.summary || `✓ ${d.updated} prix Jumia mis à jour`)
    } catch { flash('Erreur scraping Jumia') }
    setScraping(false)
  }

  const loadAll = useCallback(async () => {
    setLoading(true)

    const { data: { session } } = await supabase.auth.getSession()
    if (session) {
      setAdminId(session.user.id)
      const { data: u } = await supabase.from('users').select('name').eq('id', session.user.id).single()
      if (u?.name) setAdminName(u.name)
    }

    const [statsRes, missionsRes, kycRes, txRes, litigesRes, usersRes, entreprisesRes, questRes, casCRes] = await Promise.all([
      clientApi('/api/admin/data?type=stats').then(r => r.json()),
      clientApi('/api/admin/data?type=missions').then(r => r.json()),
      clientApi('/api/admin/data?type=kyc').then(r => r.json()),
      clientApi('/api/admin/data?type=transactions').then(r => r.json()),
      clientApi('/api/admin/data?type=litiges').then(r => r.json()),
      clientApi('/api/admin/data?type=users').then(r => r.json()),
      clientApi('/api/admin/data?type=entreprises').then(r => r.json()),
      clientApi('/api/admin/questionnaire').then(r => r.json()),
      supabase.from('cas_c_reports').select('id, reviewed_by_admin, refund_decision, refund_amount, missions(mode, category, insurance_taken, total_price)').then(r => r.data || []),
    ])

    setStats({ missions: statsRes.missions || 0, artisans: statsRes.artisans || 0, revenue: statsRes.revenue || 0 })
    setMissions(Array.isArray(missionsRes) ? missionsRes : [])
    setKycAll(Array.isArray(kycRes) ? kycRes : [])
    setArtisans(Array.isArray(kycRes) ? kycRes : [])
    setTransactions(Array.isArray(txRes) ? txRes : [])
    setLitiges(Array.isArray(litigesRes) ? litigesRes : [])
    setUsers(Array.isArray(usersRes) ? usersRes : [])
    setEntreprises(Array.isArray(entreprisesRes) ? entreprisesRes : [])
    setQuestionnaires(Array.isArray(questRes) ? questRes : [])
    setCasCReports(Array.isArray(casCRes) ? casCRes : [])

    setLoading(false)
  }, [])

  useEffect(() => { loadAll() }, [loadAll])

  useEffect(() => {
    if (tab === 'litiges' && litiges.length > 0 && !selectedLitige) {
      selectLitige(litiges[0])
    }
  }, [tab, litiges])

  useEffect(() => {
    const channel = supabase
      .channel('admin-litiges-rt')
      .on('postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'missions' },
        payload => {
          if (payload.new?.status === 'disputed') {
            setLitigeNotif(true)
            toast('Nouveau litige ouvert !', {
              duration: 6000,
              style: { background: '#FFFFFF', color: 'var(--ui-ink)', border: '1px solid rgba(180,35,24,0.4)' },
            })
            loadAll()
          }
          if (payload.new?.status !== 'disputed' && payload.old?.status === 'disputed') {
            loadAll()
          }
        }
      )
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [loadAll])

  const selectLitige = async (litige: any) => {
    setSelectedLitige(litige)
    setLitigeMessages([])
    const { data: msgs } = await supabase
      .from('chat_history')
      .select('text, type, created_at, sender_role')
      .eq('mission_id', litige.id)
      .order('created_at', { ascending: false })
      .limit(30)
    setLitigeMessages((msgs || []).reverse())
  }

  const revertLitige = async () => {
    if (!selectedLitige || !adminId) return
    flash('Un litige nécessite une décision motivée ; aucune reprise automatique.')
  }

  const closeLitige = async (favor: 'client' | 'artisan') => {
    if (!selectedLitige || !adminId) return
    const reason=window.prompt('Motif détaillé de la décision (au moins 10 caractères)')?.trim()
    if(!reason||reason.length<10){flash('Une justification détaillée est obligatoire.');return}
    setActingLitige(true)
    const response=await adminAction({action:'close_litige',missionId:selectedLitige.id,favor,reason})
    const result=await response.json()
    if(!response.ok){flash(result.error||'Décision refusée');setActingLitige(false);return}
    flash('Décision enregistrée — mouvement financier en attente de confirmation PSP.')
    setActingLitige(false)
    setSelectedLitige(null)
    loadAll()
  }

  const adminAction = async (body: object) =>
    clientApi('/api/admin/data', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })

  const approveKyc = async (artisanId: string, kycId?: string) => {
    await adminAction({ action: 'approve_kyc', artisanId, kycId })
    flash('✓ Artisan approuvé')
    loadAll()
  }

  const [kycReason, setKycReason] = useState<Record<string, string>>({})
  const rejectKyc = async (artisanId: string, kycId?: string) => {
    const reason = (kycReason[artisanId] || '').trim()
    if (reason.length < 3) { flash('Indiquez le motif du refus : l’artisan le verra.'); return }
    const res = await adminAction({ action: 'reject_kyc', artisanId, kycId, reason })
    if (res && 'ok' in res && !res.ok) { flash('Refus impossible : réessayez.'); return }
    flash('✗ Artisan refusé : il a été prévenu')
    loadAll()
  }

  const revokeKyc = async (artisanId: string) => {
    await adminAction({ action: 'revoke_kyc', artisanId })
    flash('KYC révoqué — artisan repassé en attente')
    loadAll()
  }

  const setRole = async (userId: string, role: 'client'|'artisan'|'admin') => {
    const res = await adminAction({ action: 'set_role', userId, role })
    const data = await res.json()
    if (data.ok) {
      flash(role === 'admin' ? 'Utilisateur promu Admin' : role === 'artisan' ? 'Rôle → Artisan' : 'Rôle → Client')
      loadAll()
    } else {
      flash('Erreur : ' + (data.error || 'inconnue'))
    }
  }

  const toggleArtisan = async (artisanId: string, current: boolean) => {
    await adminAction({ action: 'toggle_artisan', artisanId })
    flash(current ? 'Artisan désactivé' : 'Artisan activé')
    loadAll()
  }

  const litigeReason = (msgs: any[]) => {
    const m = msgs.find(m => m.type === 'system' && m.text?.startsWith('Litige'))
    return m?.text?.replace('Litige signalé : ', '') || null
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row" style={{ background: 'var(--ui-canvas)' }}>

      <AdminSidebar
        activeId={tab}
        onTabChange={id => { setTab(id); if (id === 'litiges') setLitigeNotif(false) }}
        litigeCount={litiges.length}
        litigeNotif={litigeNotif}
        adminName={adminName}
        questionnaireCount={questionnaires.filter(q => q.status === 'pending').length}
        casCCount={casCReports.filter(r => !r.reviewed_by_admin).length}
      />

      {/* Main */}
      <main className="afrione-admin-content" style={{ flex: 1, padding: '24px 32px', maxWidth: '1200px', minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '32px' }}>
          <div>
            <h1 style={{ fontFamily: 'var(--font-display)', fontSize: '28px', fontWeight: 700, color: 'var(--ui-ink)' }}>Administration</h1>
            <p style={{ fontSize: '13px', color: 'var(--ui-muted)', marginTop: '4px' }}>{new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            {actionMsg && <span style={{ fontSize: '12px', color: 'var(--ok)', background: 'rgba(31,107,58,0.1)', padding: '6px 14px', borderRadius: 'var(--r-pill)' }}>{actionMsg}</span>}
            {litigeNotif && (
              <button className="afrione-action" onClick={() => { setTab('litiges'); setLitigeNotif(false) }} style={{
                display: 'flex', alignItems: 'center', gap: '8px',
                background: 'rgba(180,35,24,0.08)', border: '1px solid rgba(180,35,24,0.35)',
                padding: '6px 14px', borderRadius: 'var(--r-pill)', cursor: 'pointer',
              }}>
                <Bell size={13} color="#b42318" />
                <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--danger)' }}>Nouveau litige</span>
              </button>
            )}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: 'rgba(31,107,58,0.08)', border: '1px solid rgba(31,107,58,0.2)', padding: '6px 14px', borderRadius: 'var(--r-pill)' }}>
              <span style={{ width: '8px', height: '8px', background: 'var(--ok)', borderRadius: '50%', display: 'inline-block' }} />
              <span style={{ fontSize: '12px', fontFamily: 'var(--font-body)', color: 'var(--ok)' }}>Système opérationnel</span>
            </div>
          </div>
        </div>

        {loading ? (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '200px' }}>
            <div style={{ width: '40px', height: '40px', border: '4px solid rgba(232,93,38,0.2)', borderTop: '4px solid var(--accent)', borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
          </div>
        ) : (
          <>
            {/* ===== OVERVIEW ===== */}
            {tab === 'overview' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>

                {/* Alerte litiges */}
                {litiges.length > 0 && (
                  <button className="afrione-action" onClick={() => { setTab('litiges'); setLitigeNotif(false) }} style={{
                    display: 'flex', alignItems: 'center', gap: '12px', padding: '14px 20px',
                    background: 'rgba(180,35,24,0.06)', border: '1px solid rgba(180,35,24,0.25)',
                    borderRadius: 'var(--r-card)', cursor: 'pointer', textAlign: 'left', width: '100%',
                  }}>
                    <AlertCircle size={20} color="#b42318" style={{ flexShrink: 0 }} />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 700, fontSize: '14px', color: 'var(--danger)' }}>
                        {litiges.length} litige{litiges.length > 1 ? 's' : ''} ouvert{litiges.length > 1 ? 's' : ''} — intervention requise
                      </div>
                      <div style={{ fontSize: '12px', color: 'rgba(180,35,24,0.7)', marginTop: '2px' }}>
                        Cliquez pour examiner et arbitrer
                      </div>
                    </div>
                    <span style={{ fontSize: '13px', color: 'var(--danger)', fontWeight: 600 }}>Voir →</span>
                  </button>
                )}

                {/* Parcours des artisans : à quelle étape ils sont, ce qui attend l'équipe AfriOne */}
                {(() => {
                  const docs = (k: any) => { const d = k.kyc_security?.[0]; return !!(d?.cni_front_url && d?.cni_back_url) }
                  const pendingAll = kycAll.filter(k => k.kyc_status === 'pending')
                  const toReview = pendingAll.filter(k => !!k.kyc_security?.[0]?.submitted_at).length
                  const noDocs = pendingAll.length - toReview
                  const rejected = kycAll.filter(k => k.kyc_status === 'rejected').length
                  const approved = kycAll.filter(k => k.kyc_status === 'approved').length
                  const qPending = questionnaires.filter(q => q.status === 'pending').length
                  const stages: { label: string; value: number; text: string; todo: boolean; go?: () => void; cta?: string }[] = [
                    { label: 'Inscrits, dossier non envoyé', value: noDocs, text: 'Ont créé leur profil mais n’ont pas encore envoyé leurs documents. Rien à faire de votre côté.', todo: false },
                    { label: 'Documents à vérifier', value: toReview, text: 'Dossier envoyé par l’artisan : à approuver ou à refuser avec un motif. C’est la file principale.', todo: toReview > 0, go: () => { setKycFilter('pending'); setTab('kyc') }, cta: 'Vérifier les documents' },
                    { label: 'Documents refusés', value: rejected, text: 'L’artisan a été prévenu et doit renvoyer ses documents.', todo: false },
                    { label: 'Identité validée', value: approved, text: 'Visibles dans l’annuaire et peuvent recevoir des missions.', todo: false },
                    { label: 'Questionnaires à valider', value: qPending, text: 'Tarifs, zones et matériel déclarés par l’artisan : à relire avant d’alimenter les devis.', todo: qPending > 0, go: () => { setQuestionnaireFilter('pending'); setTab('questionnaire') }, cta: 'Relire les questionnaires' },
                  ]
                  const todoCount = stages.filter(x => x.todo).length
                  return (
                    <section style={{ background: '#fff', border: '1px solid var(--ui-border)', borderRadius: 'var(--r-card)', padding: '20px' }}>
                      <h2 style={{ margin: 0, fontSize: '17px', fontWeight: 700, color: 'var(--ui-ink)' }}>Parcours des artisans</h2>
                      <p style={{ margin: '4px 0 16px', fontSize: '13px', color: 'var(--ui-muted)', lineHeight: 1.5 }}>
                        Inscription, puis carte d’identité (KYC), puis questionnaire. {todoCount ? `${todoCount} file${todoCount > 1 ? 's' : ''} à traiter ci-dessous.` : 'Rien à traiter pour le moment.'}
                      </p>
                      <div style={{ display: 'grid', gap: '10px' }}>
                        {stages.map((st, i) => (
                          <div key={st.label} style={{ display: 'flex', alignItems: 'center', gap: '14px', padding: '12px 14px', borderRadius: 'var(--r-card)', background: st.todo ? '#fff1e8' : 'var(--ui-canvas)', border: st.todo ? '1px solid rgba(207,69,13,0.3)' : '1px solid transparent', flexWrap: 'wrap' }}>
                            <span style={{ width: 28, height: 28, borderRadius: 'var(--r-pill)', display: 'grid', placeItems: 'center', background: st.todo ? '#cf450d' : '#e7e2dd', color: st.todo ? '#fff' : '#1f1a17', fontWeight: 700, fontSize: 13 }}>{i + 1}</span>
                            <div style={{ flex: '1 1 220px', minWidth: 0 }}>
                              <div style={{ fontWeight: 700, fontSize: '14px', color: 'var(--ui-ink)' }}>{st.label} <span style={{ color: st.todo ? '#9a3412' : 'var(--ui-muted)' }}>· {st.value}</span></div>
                              <div style={{ fontSize: '12.5px', color: 'var(--ui-muted)', marginTop: 2, lineHeight: 1.45 }}>{st.text}</div>
                            </div>
                            {st.go && st.todo && (
                              <button type="button" className="afrione-action" onClick={st.go} style={{ minHeight: 40, padding: '0 16px', border: 0, borderRadius: 'var(--r-pill)', background: 'var(--accent)', color: '#fff', fontWeight: 700, fontSize: 13, cursor: 'pointer' }}>
                                {st.cta} →
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    </section>
                  )
                })()}

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: '16px' }}>
                  {[
                    { label: 'Total missions',  value: stats.missions,                icon: Activity,   color: 'var(--accent)' },
                    { label: 'Artisans actifs', value: stats.artisans,                icon: Users,      color: 'var(--ok)' },
                    { label: 'CA total (FCFA)', value: stats.revenue.toLocaleString(), icon: DollarSign, color: 'var(--wait)' },
                    { label: 'KYC en attente',  value: kycAll.filter(k => k.kyc_status === 'pending' && !!k.kyc_security?.[0]?.submitted_at).length, icon: Shield, color: 'var(--ui-muted)' },
                  ].map(k => (
                    <div key={k.label} style={{ background: '#FFFFFF', border: '1px solid var(--ui-border)', borderRadius: 'var(--r-card)', padding: '20px', boxShadow: NEU_SMALL }}>
                      <k.icon size={20} style={{ color: k.color, marginBottom: '12px' }} />
                      <div style={{ fontSize: '28px', fontWeight: 700, color: 'var(--ui-ink)', fontFamily: 'var(--font-display)' }}>{k.value}</div>
                      <div style={{ fontSize: '12px', color: 'var(--ui-muted)', marginTop: '4px', fontFamily: 'var(--font-body)', textTransform: 'none' }}>{k.label}</div>
                    </div>
                  ))}
                </div>

                {/* ── Mode breakdown + Cas C ── */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: '16px' }}>
                  {/* Missions by mode */}
                  {[
                    { mode: 'urgent',   label: 'Mode Urgent',   color: 'var(--accent)', icon: <UiZap className="ui-glyph" aria-hidden="true" /> },
                    { mode: 'standard', label: 'Mode Standard', color: 'var(--ok)', icon: <UiClipboardList className="ui-glyph" aria-hidden="true" /> },
                    { mode: 'libre',    label: 'Mode Libre',    color: 'var(--ui-muted)', icon: <UiSearch className="ui-glyph" aria-hidden="true" /> },
                  ].map(m => (
                    <div key={m.mode} style={{ background: '#FFFFFF', border: '1px solid var(--ui-border)', borderRadius: 'var(--r-card)', padding: '18px', boxShadow: NEU_SMALL }}>
                      <div style={{ fontSize: '20px', marginBottom: '8px' }}>{m.icon}</div>
                      <div style={{ fontSize: '24px', fontWeight: 700, color: m.color, fontFamily: 'var(--font-display)' }}>
                        {missions.filter(ms => ms.mode === m.mode).length}
                      </div>
                      <div style={{ fontSize: '12px', color: 'var(--ui-muted)', marginTop: '4px', fontFamily: 'var(--font-body)', textTransform: 'none' }}>{m.label}</div>
                    </div>
                  ))}
                </div>

                {/* Cas C + insurance metrics */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: '16px' }}>
                  <div style={{ background: '#FFFFFF', border: '1px solid rgba(201,168,76,0.3)', borderRadius: 'var(--r-card)', padding: '18px', boxShadow: NEU_SMALL }}>
                    <div style={{ fontSize: '20px', marginBottom: '8px' }}><UiClapperboard className="ui-glyph" aria-hidden="true" /></div>
                    <div style={{ fontSize: '24px', fontWeight: 700, color: 'var(--wait)', fontFamily: 'var(--font-display)' }}>
                      {casCReports.filter(r => !r.reviewed_by_admin).length}
                    </div>
                    <div style={{ fontSize: '12px', color: 'var(--ui-muted)', marginTop: '4px', fontFamily: 'var(--font-body)', textTransform: 'none' }}>Cas C en attente</div>
                  </div>
                  <div style={{ background: '#FFFFFF', border: '1px solid var(--ui-border)', borderRadius: 'var(--r-card)', padding: '18px', boxShadow: NEU_SMALL }}>
                    <div style={{ fontSize: '20px', marginBottom: '8px' }}><UiShieldCheck className="ui-glyph" aria-hidden="true" /></div>
                    <div style={{ fontSize: '24px', fontWeight: 700, color: 'var(--ui-ink)', fontFamily: 'var(--font-display)' }}>
                      {missions.filter(m => m.insurance_taken).length}
                    </div>
                    <div style={{ fontSize: '12px', color: 'var(--ui-muted)', marginTop: '4px', fontFamily: 'var(--font-body)', textTransform: 'none' }}>Missions assurées</div>
                  </div>
                  <div style={{ background: '#FFFFFF', border: '1px solid var(--ui-border)', borderRadius: 'var(--r-card)', padding: '18px', boxShadow: NEU_SMALL }}>
                    <div style={{ fontSize: '20px', marginBottom: '8px' }}><UiWallet className="ui-glyph" aria-hidden="true" /></div>
                    <div style={{ fontSize: '24px', fontWeight: 700, color: 'var(--ui-ink)', fontFamily: 'var(--font-display)' }}>
                      {(missions.filter(m => m.insurance_taken).length * 500).toLocaleString()}
                    </div>
                    <div style={{ fontSize: '12px', color: 'var(--ui-muted)', marginTop: '4px', fontFamily: 'var(--font-body)', textTransform: 'none' }}>FCFA assurance</div>
                  </div>
                  <div style={{ background: '#FFFFFF', border: '1px solid rgba(180,35,24,0.2)', borderRadius: 'var(--r-card)', padding: '18px', boxShadow: NEU_SMALL }}>
                    <div style={{ fontSize: '20px', marginBottom: '8px' }}><UiCircle className="ui-glyph" aria-hidden="true" /></div>
                    <div style={{ fontSize: '24px', fontWeight: 700, color: 'var(--danger)', fontFamily: 'var(--font-display)' }}>
                      {artisans.filter((a: any) => (a.cas_c_count || 0) / Math.max(a.total_missions || 1, 1) > 0.1).length}
                    </div>
                    <div style={{ fontSize: '12px', color: 'var(--ui-muted)', marginTop: '4px', fontFamily: 'var(--font-body)', textTransform: 'none' }}>Artisans à risque (&gt;10%)</div>
                  </div>
                </div>

                {/* Bouton Sync Jumia */}
                <button className="afrione-action" onClick={triggerScrape} disabled={scraping} style={{
                  display: 'flex', alignItems: 'center', gap: '10px', padding: '14px 20px', width: '100%',
                  background: 'rgba(232,93,38,0.06)', border: '1.5px dashed rgba(232,93,38,0.35)',
                  borderRadius: 'var(--r-card)', cursor: scraping ? 'default' : 'pointer', textAlign: 'left',
                  opacity: scraping ? 0.7 : 1, transition: 'all 0.15s',
                }}>
                  <span style={{ fontSize: '20px' }}>{scraping ? '' : ''}</span>
                  <div style={{ flex: 1 }}>
                    <div className="afrione-gradient-text" style={{ fontWeight: 700, fontSize: '14px' }}>
                      {scraping ? 'Synchronisation Jumia CI en cours…' : 'Synchroniser les prix Jumia CI'}
                    </div>
                    <div style={{ fontSize: '12px', color: 'rgba(232,93,38,0.55)', marginTop: '2px' }}>
                      Met à jour les prix + photos depuis Jumia CI pour tous les matériaux
                    </div>
                  </div>
                  {!scraping && <span className="afrione-gradient-text" style={{ fontSize: '12px', fontWeight: 600 }}>Lancer →</span>}
                </button>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,320px),1fr))', gap: '24px' }}>
                  <div style={{ background: '#FFFFFF', border: '1px solid var(--ui-border)', borderRadius: 'var(--r-card)', padding: '24px', boxShadow: NEU_SMALL }}>
                    <h2 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--ui-ink)', marginBottom: '16px' }}>Missions récentes</h2>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {missions.slice(0, 5).map(m => (
                        <div key={m.id} style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '10px 12px', background: 'var(--ui-canvas)', borderRadius: 'var(--r-control)', border: '1px solid var(--ui-border)' }}>
                          <div style={{ flex: 1 }}>
                            <div style={{ fontSize: '13px', fontWeight: 500, color: 'var(--ui-ink)' }}>{m.users?.name || 'Client'} → {m.artisan_pros?.users?.name || '—'}</div>
                            <div style={{ fontSize: '12px', color: 'var(--ui-muted)' }}>{m.category || '—'} · {m.quartier || 'Abidjan'}</div>
                          </div>
                          <span style={{ fontSize: '12px', padding: '3px 8px', borderRadius: 'var(--r-pill)', fontWeight: 500, background: 'rgba(232,93,38,0.1)', color: 'var(--accent)' }}>{m.status}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div style={{ background: '#FFFFFF', border: '1px solid var(--ui-border)', borderRadius: 'var(--r-card)', padding: '24px', boxShadow: NEU_SMALL }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
                      <h2 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--ui-ink)' }}>KYC en attente</h2>
                      <span style={{ fontSize: '12px', color: 'var(--accent)', background: 'rgba(232,93,38,0.1)', padding: '3px 10px', borderRadius: 'var(--r-pill)' }}>{kycAll.filter(k => k.kyc_status === 'pending' && !!k.kyc_security?.[0]?.submitted_at).length} en attente</span>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {kycAll.filter(k => k.kyc_status === 'pending' && !!k.kyc_security?.[0]?.submitted_at).slice(0, 5).map(k => (
                        <div key={k.id} style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '10px 12px', background: 'var(--ui-canvas)', borderRadius: 'var(--r-control)', border: '1px solid var(--ui-border)' }}>
                          <div style={{ flex: 1 }}>
                            <div style={{ fontSize: '13px', fontWeight: 500, color: 'var(--ui-ink)' }}>{k.users?.name || '—'}</div>
                            <div style={{ fontSize: '12px', color: 'var(--ui-muted)' }}>{metierDisplay(k.metier).label} · {new Date(k.created_at).toLocaleDateString('fr-FR')}</div>
                          </div>
                          <div style={{ display: 'flex', gap: '6px' }}>
                            <button className="afrione-action afrione-action--icon" onClick={() => approveKyc(k.id, k.kyc_security?.[0]?.id)} style={{ width: '28px', height: '28px', background: 'rgba(31,107,58,0.15)', border: '1px solid rgba(31,107,58,0.3)', borderRadius: 'var(--r-control)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--ok)' }}>
                              <CheckCircle size={14} />
                            </button>
                            <button className="afrione-action afrione-action--icon" onClick={() => rejectKyc(k.id, k.kyc_security?.[0]?.id)} style={{ width: '28px', height: '28px', background: 'rgba(180,35,24,0.12)', border: '1px solid rgba(180,35,24,0.25)', borderRadius: 'var(--r-control)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--danger)' }}>
                              <X size={14} />
                            </button>
                          </div>
                        </div>
                      ))}
                      {kycAll.filter(k => k.kyc_status === 'pending' && !!k.kyc_security?.[0]?.submitted_at).length === 0 && <p style={{ fontSize: '13px', color: 'var(--ui-muted)', textAlign: 'center', padding: '24px 0' }}>Aucun KYC en attente </p>}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ===== LITIGES ===== */}
            {tab === 'litiges' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <h2 style={{ fontSize: '20px', fontWeight: 700, color: 'var(--ui-ink)', margin: 0 }}>Litiges & Arbitrage</h2>
                  <span style={{
                    fontSize: '12px', padding: '4px 12px', borderRadius: 'var(--r-pill)', fontWeight: 700,
                    background: litiges.length > 0 ? 'rgba(180,35,24,0.1)' : 'rgba(31,107,58,0.1)',
                    color: litiges.length > 0 ? '#b42318' : '#1f6b3a',
                  }}>
                    {litiges.length > 0 ? `${litiges.length} ouvert${litiges.length > 1 ? 's' : ''}` : '✓ Aucun litige'}
                  </span>
                </div>

                {litiges.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '80px 0', color: 'var(--ui-muted)' }}>
                    <p style={{ fontSize: '48px', marginBottom: '16px' }}><UiScale className="ui-glyph" aria-hidden="true" /></p>
                    <p style={{ fontSize: '16px', color: 'var(--ui-ink)', fontWeight: 600, marginBottom: '8px' }}>Aucun litige en cours</p>
                    <p style={{ fontSize: '13px' }}>Tous les litiges ont été résolus.</p>
                  </div>
                ) : (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,300px),1fr))', gap: '16px', minHeight: '600px' }}>

                    {/* ── Colonne gauche : liste ── */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', overflowY: 'auto' }}>
                      {litiges.map(l => {
                        const active = selectedLitige?.id === l.id
                        return (
                          <button className="afrione-action" key={l.id} onClick={() => selectLitige(l)} style={{
                            width: '100%', textAlign: 'left', padding: '14px 16px', borderRadius: 'var(--r-card)', cursor: 'pointer',
                            background: active ? 'rgba(180,35,24,0.06)' : '#FFFFFF',
                            border: `1.5px solid ${active ? '#b42318' : 'var(--ui-border)'}`,
                            boxShadow: active ? 'none' : NEU_SMALL,
                            transition: 'all 0.12s',
                          }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px' }}>
                              <div style={{
                                width: '8px', height: '8px', borderRadius: '50%', flexShrink: 0,
                                background: 'var(--danger)',
                                boxShadow: active ? '0 0 8px rgba(180,35,24,0.6)' : '0 0 4px rgba(180,35,24,0.3)',
                              }} />
                              <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--ui-ink)', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {l.users?.name || 'Client'}
                              </span>
                            </div>
                            <div style={{ fontSize: '12px', color: 'var(--ui-muted)', marginBottom: '6px', paddingLeft: '18px' }}>
                              vs {l.artisan_pros?.users?.name || '—'} · {l.artisan_pros?.metier || l.category || '—'}
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingLeft: '18px' }}>
                              <span style={{ fontSize: '12px', color: 'rgba(180,35,24,0.6)' }}>
                                {l.updated_at ? new Date(l.updated_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) : '—'}
                              </span>
                              {l.total_price > 0 && (
                                <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--ui-ink)', fontFamily: 'var(--font-body)' }}>
                                  {l.total_price.toLocaleString()} F
                                </span>
                              )}
                            </div>
                          </button>
                        )
                      })}
                    </div>

                    {/* ── Colonne droite : détail ── */}
                    {selectedLitige && (
                      <div style={{
                        background: '#FFFFFF', border: '1px solid var(--ui-border)',
                        borderRadius: 'var(--r-card)', padding: '28px', overflowY: 'auto',
                        display: 'flex', flexDirection: 'column', gap: '20px',
                        boxShadow: NEU_SHADOW,
                      }}>

                        {/* En-tête */}
                        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px' }}>
                          <div>
                            <div style={{
                              display: 'inline-flex', alignItems: 'center', gap: '6px',
                              background: 'rgba(180,35,24,0.08)', border: '1px solid rgba(180,35,24,0.2)',
                              padding: '3px 10px', borderRadius: 'var(--r-pill)', marginBottom: '10px',
                            }}>
                              <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'var(--danger)', display: 'inline-block' }} />
                              <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--danger)', letterSpacing: '0' }}>Litige ouvert</span>
                            </div>
                            <div style={{ fontSize: '19px', fontWeight: 700, color: 'var(--ui-ink)', marginBottom: '4px' }}>
                              {selectedLitige.users?.name || 'Client'}
                              <span style={{ color: 'var(--ui-muted)', fontWeight: 400, margin: '0 8px' }}>vs</span>
                              {selectedLitige.artisan_pros?.users?.name || 'Artisan'}
                            </div>
                            <div style={{ fontSize: '12px', color: 'var(--ui-muted)' }}>
                              {selectedLitige.category || selectedLitige.artisan_pros?.metier || '—'} · {selectedLitige.quartier || 'Abidjan'}
                            </div>
                          </div>
                          {selectedLitige.total_price > 0 && (
                            <div style={{
                              textAlign: 'right', flexShrink: 0, padding: '12px 16px',
                              background: 'rgba(180,35,24,0.05)', border: '1px solid rgba(180,35,24,0.15)',
                              borderRadius: 'var(--r-card)',
                            }}>
                              <div style={{ fontSize: '24px', fontWeight: 700, color: 'var(--ui-ink)', fontFamily: 'var(--font-body)', lineHeight: 1 }}>
                                {selectedLitige.total_price.toLocaleString()}
                              </div>
                              <div style={{ fontSize: '12px', color: 'var(--danger)', marginTop: '4px', fontWeight: 600 }}>FCFA en litige</div>
                            </div>
                          )}
                        </div>

                        {/* Raison du litige */}
                        <div style={{ background: 'rgba(180,35,24,0.04)', border: '1px solid rgba(180,35,24,0.15)', borderRadius: 'var(--r-card)', padding: '16px' }}>
                          <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--danger)', letterSpacing: '0', marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '5px' }}>
                            <AlertCircle size={11} /> RAISON DU LITIGE
                          </div>
                          {litigeMessages.length === 0 ? (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--ui-muted)', fontSize: '13px' }}>
                              <div style={{ width: '14px', height: '14px', border: '2px solid rgba(180,35,24,0.2)', borderTop: '2px solid var(--danger)', borderRadius: '50%', animation: 'spin 1s linear infinite', flexShrink: 0 }} />
                              Chargement…
                            </div>
                          ) : (
                            <p style={{ fontSize: '14px', color: 'var(--ui-ink)', lineHeight: '1.6', margin: 0 }}>
                              {litigeReason(litigeMessages) || 'Raison non spécifiée dans le chat.'}
                            </p>
                          )}
                        </div>

                        {/* Conversation */}
                        {litigeMessages.length > 0 && (
                          <div>
                            <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--ui-muted)', letterSpacing: '0', marginBottom: '10px' }}>Conversation</div>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '220px', overflowY: 'auto', paddingRight: '4px' }}>
                              {litigeMessages.slice(-8).map((msg: any, i: number) => {
                                const isArtisan = msg.sender_role === 'artisan'
                                const isSystem  = msg.type === 'system'
                                const isLitigeMsg = msg.text?.startsWith('Litige')
                                if (isSystem && !isLitigeMsg) return null
                                return (
                                  <div key={i} style={{
                                    padding: '10px 12px', borderRadius: 'var(--r-control)',
                                    background: isLitigeMsg
                                      ? 'rgba(180,35,24,0.05)'
                                      : isArtisan
                                        ? 'rgba(232,93,38,0.05)'
                                        : 'rgba(31,107,58,0.05)',
                                    border: `1px solid ${isLitigeMsg ? 'rgba(180,35,24,0.15)' : 'var(--ui-border)'}`,
                                  }}>
                                    <div className={!isLitigeMsg && isArtisan ? 'afrione-gradient-text' : ''} style={{ fontSize: '12px', fontWeight: 700, marginBottom: '4px',
                                      color: isLitigeMsg ? '#b42318' : isArtisan ? undefined : '#1f6b3a',
                                    }}>
                                      {isArtisan ? 'ARTISAN' : 'CLIENT'}
                                    </div>
                                    <div style={{ fontSize: '13px', color: 'var(--ui-ink)', lineHeight: '1.4' }}>
                                      {msg.text?.replace('Litige signalé : ', '')}
                                    </div>
                                  </div>
                                )
                              })}
                            </div>
                            <Link href={`/warroom/${selectedLitige.id}`} target="_blank" style={{
                              display: 'flex', alignItems: 'center', gap: '6px', marginTop: '10px',
                              color: 'var(--ui-muted)', textDecoration: 'none', fontSize: '12px',
                            }}>
                              <ExternalLink size={12} /> Voir toute la conversation
                            </Link>
                          </div>
                        )}

                        {/* ── DÉCISION ── */}
                        <div style={{ borderTop: '1px solid var(--ui-border)', paddingTop: '20px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                          <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--ui-muted)', letterSpacing: '0', marginBottom: '2px' }}>Décision de l'arbitre</div>

                          {/* Revenir en arrière */}
                          <button className="afrione-action"
                            onClick={revertLitige}
                            disabled={actingLitige}
                            style={{
                              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px',
                              width: '100%', padding: '16px', borderRadius: 'var(--r-card)', cursor: 'pointer',
                              background: '#C9A84C', color: '#FFFFFF',
                              border: 'none', fontWeight: 700, fontSize: '15px',
                              opacity: actingLitige ? 0.5 : 1,
                              boxShadow: '0 4px 20px rgba(201,168,76,0.3)',
                              transition: 'all 0.15s',
                            }}
                          >
                            <RotateCcw size={17} />
                            {actingLitige ? 'Traitement…' : 'Revenir en arrière — reprendre la mission'}
                          </button>

                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                            <button className="afrione-action"
                              onClick={() => closeLitige('client')}
                              disabled={actingLitige}
                              style={{
                                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
                                padding: '13px', borderRadius: 'var(--r-control)', cursor: 'pointer',
                                background: 'rgba(180,35,24,0.08)', border: '1px solid rgba(180,35,24,0.25)',
                                color: 'var(--danger)', fontWeight: 700, fontSize: '13px',
                                opacity: actingLitige ? 0.5 : 1,
                              }}
                            >
                              <DollarSign size={14} /> Rembourser le client
                            </button>
                            <button className="afrione-action"
                              onClick={() => closeLitige('artisan')}
                              disabled={actingLitige}
                              style={{
                                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
                                padding: '13px', borderRadius: 'var(--r-control)', cursor: 'pointer',
                                background: 'rgba(31,107,58,0.08)', border: '1px solid rgba(31,107,58,0.25)',
                                color: 'var(--ok)', fontWeight: 700, fontSize: '13px',
                                opacity: actingLitige ? 0.5 : 1,
                              }}
                            >
                              <CheckCircle size={14} /> Payer l'artisan
                            </button>
                          </div>

                          <div style={{
                            display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '6px',
                            padding: '12px', background: 'var(--ui-canvas)', borderRadius: 'var(--r-control)',
                            border: '1px solid var(--ui-border)',
                          }}>
                            {[
                              { label: 'Revenir', desc: 'Mission reprend, litige clos' },
                              { label: 'Rembourser', desc: 'Escrow → client, mission terminée' },
                              { label: 'Payer artisan', desc: 'Escrow → artisan, mission terminée' },
                            ].map(h => (
                              <div key={h.label} style={{ textAlign: 'center' }}>
                                <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--ui-muted)', marginBottom: '2px' }}>{h.label}</div>
                                <div style={{ fontSize: '12px', color: 'var(--ui-muted)', lineHeight: '1.4' }}>{h.desc}</div>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* ===== KYC ===== */}
            {tab === 'kyc' && (() => {
              const pending  = kycAll.filter(k => k.kyc_status === 'pending' && !!k.kyc_security?.[0]?.submitted_at)
              const approved = kycAll.filter(k => k.kyc_status === 'approved')
              const rejected = kycAll.filter(k => k.kyc_status === 'rejected')
              const shown    = kycFilter === 'pending' ? pending : kycFilter === 'approved' ? approved : rejected

              const FILTERS: { id: 'pending'|'approved'|'rejected'; label: string; count: number; color: string; bg: string }[] = [
                { id: 'pending',  label: 'À valider',  count: pending.length,  color: 'var(--wait)', bg: 'rgba(201,168,76,0.1)'  },
                { id: 'approved', label: 'Validés',    count: approved.length, color: 'var(--ok)', bg: 'rgba(31,107,58,0.1)'   },
                { id: 'rejected', label: 'Rejetés',    count: rejected.length, color: 'var(--danger)', bg: 'rgba(180,35,24,0.1)'   },
              ]

              return (
                <div>
                  {/* Header + compteurs */}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px', marginBottom: '24px' }}>
                    <h2 style={{ fontSize: '20px', fontWeight: 700, color: 'var(--ui-ink)', margin: 0 }}>Artisans — KYC</h2>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      {FILTERS.map(f => (
                        <button className="afrione-action" key={f.id} onClick={() => setKycFilter(f.id)} style={{
                          display: 'flex', alignItems: 'center', gap: '6px',
                          padding: '6px 14px', borderRadius: 'var(--r-pill)', cursor: 'pointer',
                          border: kycFilter === f.id ? `1.5px solid ${f.color}` : '1.5px solid var(--ui-border)',
                          background: kycFilter === f.id ? f.bg : '#FFFFFF',
                          color: kycFilter === f.id ? f.color : 'var(--ui-muted)',
                          fontSize: '12px', fontWeight: 600, transition: 'all 0.15s',
                          boxShadow: kycFilter === f.id ? 'none' : NEU_SMALL,
                        }}>
                          {f.label}
                          <span style={{
                            minWidth: '18px', height: '18px', borderRadius: 'var(--r-control)', padding: '0 4px',
                            background: kycFilter === f.id ? f.color : 'var(--ui-border)',
                            color: kycFilter === f.id ? 'white' : 'var(--ui-muted)',
                            fontSize: '12px', fontWeight: 700,
                            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                          }}>{f.count}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Liste */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {shown.length === 0 ? (
                      <div style={{ textAlign: 'center', padding: '64px', color: 'var(--ui-muted)' }}>
                        <p style={{ fontSize: '40px', marginBottom: '12px' }}>
                          {kycFilter === 'pending' ? '' : kycFilter === 'approved' ? '' : ''}
                        </p>
                        <p style={{ fontSize: '15px' }}>
                          {kycFilter === 'pending' ? 'Aucun artisan en attente' : kycFilter === 'approved' ? 'Aucun artisan validé' : 'Aucun artisan rejeté'}
                        </p>
                      </div>
                    ) : shown.map(k => {
                      const kycDoc = k.kyc_security?.[0] || null
                      const hasCni = !!(kycDoc?.cni_front_url || kycDoc?.cni_back_url)
                      const hasDiploma = (kycDoc?.diploma_urls || []).length > 0
                      const statusColor = k.kyc_status === 'approved' ? '#1f6b3a' : k.kyc_status === 'rejected' ? '#b42318' : '#7a5200'
                      const statusBg    = k.kyc_status === 'approved' ? 'rgba(31,107,58,0.1)' : k.kyc_status === 'rejected' ? 'rgba(180,35,24,0.1)' : 'rgba(201,168,76,0.1)'
                      const statusLabel = k.kyc_status === 'approved' ? '✓ Validé' : k.kyc_status === 'rejected' ? '✗ Rejeté' : hasCni ? 'Docs envoyés' : 'Sans documents'
                      const borderColor = k.kyc_status === 'approved' ? 'rgba(31,107,58,0.3)' : k.kyc_status === 'rejected' ? 'rgba(180,35,24,0.2)' : hasCni ? 'rgba(232,93,38,0.2)' : 'var(--ui-border)'

                      return (
                        <div key={k.id} style={{ background: '#FFFFFF', border: `1px solid ${borderColor}`, borderRadius: 'var(--r-card)', padding: '18px 20px', boxShadow: NEU_SMALL }}>
                          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '14px', flexWrap: 'wrap' }}>
                            {/* Avatar */}
                            <div style={{ width: '44px', height: '44px', background: 'rgba(232,93,38,0.08)', borderRadius: 'var(--r-control)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '18px', flexShrink: 0, overflow: 'hidden' }}>
                              {k.users?.avatar_url ? <img src={k.users.avatar_url} style={{ width: '100%', height: '100%', objectFit: 'cover' }} alt="" /> : ''}
                            </div>

                            {/* Info */}
                            <div style={{ flex: 1, minWidth: '180px' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '3px', flexWrap: 'wrap' }}>
                                <span style={{ fontSize: '14px', fontWeight: 600, color: 'var(--ui-ink)' }}>{k.users?.name || '—'}</span>
                                <span style={{ fontSize: '12px', padding: '2px 8px', borderRadius: 'var(--r-pill)', background: statusBg, color: statusColor, fontWeight: 700 }}>
                                  {statusLabel}
                                </span>
                              </div>
                              <div style={{ fontSize: '12px', color: 'var(--ui-muted)', marginBottom: '8px' }}>
                                {metierDisplay(k.metier).label} · {k.users?.email || '—'} · Inscrit le {new Date(k.created_at).toLocaleDateString('fr-FR')}
                                {kycDoc?.reviewed_at && (
                                  <span style={{ marginLeft: '8px', color: 'var(--ui-muted)' }}>
                                    · Traité le {new Date(kycDoc.reviewed_at).toLocaleDateString('fr-FR')}
                                  </span>
                                )}
                              </div>
                              {/* Documents */}
                              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                                {kycDoc?.cni_front_url && (
                                  <a href={kycDoc.cni_front_url} target="_blank" rel="noreferrer"  style={{color: 'var(--accent-ink)', fontSize: '12px', textDecoration: 'none', background: 'rgba(232,93,38,0.07)', border: '1px solid rgba(232,93,38,0.2)', padding: '3px 10px', borderRadius: 'var(--r-pill)' }}>
                                     CNI Recto
                                  </a>
                                )}
                                {kycDoc?.cni_back_url && (
                                  <a href={kycDoc.cni_back_url} target="_blank" rel="noreferrer"  style={{color: 'var(--accent-ink)', fontSize: '12px', textDecoration: 'none', background: 'rgba(232,93,38,0.07)', border: '1px solid rgba(232,93,38,0.2)', padding: '3px 10px', borderRadius: 'var(--r-pill)' }}>
                                     CNI Verso
                                  </a>
                                )}
                                {hasDiploma && (
                                  <a href={kycDoc.diploma_urls[0]} target="_blank" rel="noreferrer" style={{ fontSize: '12px', color: 'var(--wait)', textDecoration: 'none', background: 'rgba(201,168,76,0.08)', border: '1px solid rgba(201,168,76,0.2)', padding: '3px 10px', borderRadius: 'var(--r-pill)' }}>
                                     Diplôme
                                  </a>
                                )}
                                {!hasCni && !hasDiploma && (
                                  <span style={{ fontSize: '12px', color: 'var(--ui-muted)', fontStyle: 'italic' }}>Aucun document uploadé</span>
                                )}
                              </div>
                            </div>

                            {/* Actions selon statut */}
                            <div style={{ display: 'flex', gap: '8px', flexShrink: 0, alignSelf: 'center', flexWrap: 'wrap' }}>
                              {k.kyc_status === 'pending' && (
                                <>
                                  <input value={kycReason[k.id] || ''} onChange={e => setKycReason(m => ({ ...m, [k.id]: e.target.value }))}
                                    placeholder="Motif si refus (ex. photo floue) : l’artisan le verra" aria-label="Motif du refus"
                                    style={{ flex: '1 1 100%', minHeight: 38, padding: '0 12px', border: '1px solid var(--ui-border)', borderRadius: 'var(--r-control)', fontSize: 13 }} />
                                  <button className="afrione-action" onClick={() => approveKyc(k.id, kycDoc?.id)} style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 16px', background: 'rgba(31,107,58,0.1)', border: '1px solid rgba(31,107,58,0.3)', borderRadius: 'var(--r-control)', cursor: 'pointer', fontSize: '12px', fontWeight: 600, color: 'var(--ok)' }}>
                                    <CheckCircle size={13} /> Approuver
                                  </button>
                                  <button className="afrione-action" onClick={() => rejectKyc(k.id, kycDoc?.id)} style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 16px', background: 'rgba(180,35,24,0.08)', border: '1px solid rgba(180,35,24,0.2)', borderRadius: 'var(--r-control)', cursor: 'pointer', fontSize: '12px', fontWeight: 600, color: 'var(--danger)' }}>
                                    <X size={13} /> Rejeter
                                  </button>
                                </>
                              )}
                              {k.kyc_status === 'approved' && (
                                <button className="afrione-action" onClick={() => revokeKyc(k.id)} style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 16px', background: 'var(--ui-canvas)', border: '1px solid var(--ui-border)', borderRadius: 'var(--r-control)', cursor: 'pointer', fontSize: '12px', fontWeight: 600, color: 'var(--ui-muted)' }}>
                                  <RotateCcw size={13} /> Révoquer
                                </button>
                              )}
                              {k.kyc_status === 'rejected' && (
                                <button className="afrione-action" onClick={() => approveKyc(k.id, kycDoc?.id)} style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 16px', background: 'rgba(31,107,58,0.08)', border: '1px solid rgba(31,107,58,0.25)', borderRadius: 'var(--r-control)', cursor: 'pointer', fontSize: '12px', fontWeight: 600, color: 'var(--ok)' }}>
                                  <CheckCircle size={13} /> Réhabiliter
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )
            })()}

            {/* ===== MISSIONS ===== */}
            {tab === 'missions' && (
              <div>
                <h2 style={{ fontSize: '20px', fontWeight: 700, color: 'var(--ui-ink)', marginBottom: '20px' }}>Toutes les missions ({missions.length})</h2>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {missions.map(m => (
                    <div key={m.id} style={{ background: '#FFFFFF', border: '1px solid var(--ui-border)', borderRadius: 'var(--r-control)', padding: '16px', display: 'flex', alignItems: 'center', gap: '16px', boxShadow: NEU_SMALL }}>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: '14px', fontWeight: 500, color: 'var(--ui-ink)' }}>{m.users?.name || 'Client'} → {m.artisan_pros?.users?.name || 'Non assigné'}</div>
                        <div style={{ fontSize: '12px', color: 'var(--ui-muted)' }}>{m.category || '—'} · {m.quartier || 'Abidjan'} · {new Date(m.created_at).toLocaleDateString('fr-FR')}</div>
                      </div>
                      <span style={{ fontSize: '12px', padding: '4px 10px', borderRadius: 'var(--r-pill)', fontWeight: 500, background: 'rgba(232,93,38,0.1)', color: 'var(--accent)' }}>{m.status}</span>
                    </div>
                  ))}
                  {missions.length === 0 && <p style={{ textAlign: 'center', color: 'var(--ui-muted)', padding: '48px' }}>Aucune mission</p>}
                </div>
              </div>
            )}

            {/* ===== ARTISANS ===== */}
            {tab === 'artisans' && (
              <div>
                <h2 style={{ fontSize: '20px', fontWeight: 700, color: 'var(--ui-ink)', marginBottom: '20px' }}>Tous les artisans ({artisans.length})</h2>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {artisans.map(a => (
                    <div key={a.id} style={{ background: '#FFFFFF', border: '1px solid var(--ui-border)', borderRadius: 'var(--r-control)', padding: '16px', display: 'flex', alignItems: 'center', gap: '16px', boxShadow: NEU_SMALL }}>
                      <div style={{ width: '40px', height: '40px', borderRadius: 'var(--r-control)', overflow: 'hidden', background: 'rgba(232,93,38,0.08)', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        {a.users?.avatar_url ? <img src={a.users.avatar_url} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <span><UiCircle className="ui-glyph" aria-hidden="true" /></span>}
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: '14px', fontWeight: 500, color: 'var(--ui-ink)' }}>{a.users?.name || '—'}</div>
                        <div style={{ fontSize: '12px', color: 'var(--ui-muted)' }}>{metierDisplay(a.metier).label} · {a.rating_avg?.toFixed(1) || '0.0'} · {a.mission_count || 0} missions</div>
                      </div>
                      <span style={{
                        fontSize: '12px', padding: '3px 10px', borderRadius: 'var(--r-pill)',
                        background: a.kyc_status === 'approved' ? 'rgba(31,107,58,0.1)' : 'rgba(201,168,76,0.1)',
                        color: a.kyc_status === 'approved' ? '#1f6b3a' : '#7a5200',
                      }}>{a.kyc_status}</span>
                      <button className="afrione-action" onClick={() => toggleArtisan(a.id, a.is_available)} style={{
                        padding: '6px 14px', borderRadius: 'var(--r-control)', border: '1px solid var(--ui-border)', cursor: 'pointer', fontSize: '12px', fontWeight: 500,
                        background: a.is_available ? 'rgba(31,107,58,0.1)' : 'rgba(180,35,24,0.08)',
                        color: a.is_available ? '#1f6b3a' : '#b42318',
                      }}>
                        {a.is_available ? '● Actif' : '● Inactif'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ===== TRANSACTIONS ===== */}
            {tab === 'transactions' && (() => {
              const totalVolume   = transactions.reduce((s, t) => s + (t.amount || 0), 0)
              const totalFees     = transactions.reduce((s, t) => s + (t.platform_fee || 0), 0)
              const totalArtisan  = transactions.reduce((s, t) => s + (t.artisan_amount || 0), 0)
              const released      = transactions.filter(t => t.status === 'released').length
              const escrow        = transactions.filter(t => t.status === 'escrow').length

              const STATUS_TX: Record<string, { label: string; color: string; bg: string }> = {
                pending:   { label: 'En attente',  color: 'var(--wait)', bg: 'rgba(201,168,76,0.1)'   },
                escrow:    { label: 'Escrow',       color: 'var(--ui-muted)', bg: 'rgba(107,97,90,0.1)'   },
                released:  { label: 'Libéré',       color: 'var(--ok)', bg: 'rgba(31,107,58,0.1)'    },
                refunded:  { label: 'Remboursé',    color: 'var(--danger)', bg: 'rgba(180,35,24,0.1)'    },
              }

              return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                    <h2 style={{ fontSize: '20px', fontWeight: 700, color: 'var(--ui-ink)', margin: 0 }}>
                      Transactions <span style={{ fontSize: '14px', fontWeight: 400, color: 'var(--ui-muted)' }}>({transactions.length})</span>
                    </h2>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '12px', padding: '4px 12px', borderRadius: 'var(--r-pill)', background: 'rgba(31,107,58,0.1)', color: 'var(--ok)', fontWeight: 600 }}>{released} libérées</span>
                      <span style={{ fontSize: '12px', padding: '4px 12px', borderRadius: 'var(--r-pill)', background: 'rgba(107,97,90,0.1)', color: 'var(--ui-muted)', fontWeight: 600 }}>{escrow} en escrow</span>
                    </div>
                  </div>

                  {/* Stats rapides */}
                  {transactions.length > 0 && (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: '12px' }}>
                      {[
                        { label: 'Volume total',   value: totalVolume.toLocaleString()  + ' FCFA', color: 'var(--ui-ink)' },
                        { label: 'Commissions',    value: totalFees.toLocaleString()    + ' FCFA', color: 'var(--wait)' },
                        { label: 'Payé artisans',  value: totalArtisan.toLocaleString() + ' FCFA', color: 'var(--ok)' },
                      ].map(s => (
                        <div key={s.label} style={{ background: '#FFFFFF', border: '1px solid var(--ui-border)', borderRadius: 'var(--r-card)', padding: '16px', boxShadow: NEU_SMALL }}>
                          <div style={{ fontSize: '20px', fontWeight: 700, color: s.color, fontFamily: 'var(--font-body)' }}>{s.value}</div>
                          <div style={{ fontSize: '12px', color: 'var(--ui-muted)', marginTop: '4px', textTransform: 'none', letterSpacing: '0' }}>{s.label}</div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {transactions.map(t => {
                      const st = STATUS_TX[t.status] || STATUS_TX.pending
                      return (
                        <div key={t.id} style={{ background: '#FFFFFF', border: '1px solid var(--ui-border)', borderRadius: 'var(--r-control)', padding: '16px 20px', display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap', boxShadow: NEU_SMALL }}>
                          <div style={{ flex: 1, minWidth: '180px' }}>
                            <div style={{ fontSize: '14px', fontWeight: 500, color: 'var(--ui-ink)' }}>
                              {t.missions?.users?.name || 'Client'} · <span style={{ color: 'var(--ui-muted)', fontSize: '13px' }}>{t.missions?.category || '—'}</span>
                            </div>
                            <div style={{ fontSize: '12px', color: 'var(--ui-muted)', marginTop: '2px' }}>
                              {new Date(t.created_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })}
                              {' · '}{t.payment_method || 'Wave'}
                              {t.wave_transaction_id && <span style={{ marginLeft: '6px', fontFamily: 'var(--font-body)', fontSize: '12px', color: 'var(--ui-muted)' }}>{t.wave_transaction_id}</span>}
                            </div>
                          </div>
                          <div style={{ textAlign: 'right', flexShrink: 0 }}>
                            <div style={{ fontSize: '16px', fontWeight: 700, color: 'var(--ui-ink)', fontFamily: 'var(--font-body)' }}>{(t.amount || 0).toLocaleString()} F</div>
                            <div style={{ fontSize: '12px', color: 'var(--ui-muted)', marginTop: '1px' }}>
                              <span style={{ color: 'var(--ok)' }}>{(t.artisan_amount || 0).toLocaleString()} F artisan</span>
                              {t.platform_fee > 0 && <span style={{ color: 'var(--wait)', marginLeft: '6px' }}>+{(t.platform_fee || 0).toLocaleString()} F commission</span>}
                            </div>
                          </div>
                          <span style={{ fontSize: '12px', padding: '4px 12px', borderRadius: 'var(--r-pill)', fontWeight: 600, background: st.bg, color: st.color, flexShrink: 0 }}>{st.label}</span>
                        </div>
                      )
                    })}
                    {transactions.length === 0 && (
                      <div style={{ textAlign: 'center', padding: '64px 20px', color: 'var(--ui-muted)' }}>
                        <p style={{ fontSize: '36px', marginBottom: '12px' }}><UiCreditCard className="ui-glyph" aria-hidden="true" /></p>
                        <p style={{ fontSize: '15px', color: 'var(--ui-ink)', fontWeight: 600, marginBottom: '8px' }}>Aucune transaction</p>
                        <p style={{ fontSize: '13px', lineHeight: '1.6' }}>Les transactions apparaissent ici quand un client effectue un paiement Wave/Orange pour une mission.</p>
                      </div>
                    )}
                  </div>
                </div>
              )
            })()}

            {/* ===== ENTREPRISES ===== */}
            {tab === 'entreprises' && (() => {
              const kpis = [
                { label: 'Total',      value: entreprises.length,                                    color: 'var(--ui-ink)' },
                { label: 'En attente', value: entreprises.filter(e => e.kyc_status === 'pending').length,  color: 'var(--wait)' },
                { label: 'Approuvées', value: entreprises.filter(e => e.kyc_status === 'approved').length, color: 'var(--ok)' },
                { label: 'Rejetées',   value: entreprises.filter(e => e.kyc_status === 'rejected').length, color: 'var(--danger)' },
              ]
              const filtered = entreprisesFilter === 'all'
                ? entreprises
                : entreprises.filter(e => e.kyc_status === entreprisesFilter)

              const approveEntreprise = async (id: string) => {
                await clientApi('/api/admin/data', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'approve_entreprise', entrepriseId: id }) })
                setEntreprises(es => es.map(e => e.id === id ? { ...e, kyc_status: 'approved', is_active: true } : e))
                flash('✓ Entreprise approuvée')
              }
              const rejectEntreprise = async (id: string) => {
                await clientApi('/api/admin/data', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'reject_entreprise', entrepriseId: id }) })
                setEntreprises(es => es.map(e => e.id === id ? { ...e, kyc_status: 'rejected', is_active: false } : e))
                flash('Entreprise rejetée')
              }

              return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                  {/* KPIs */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: '12px' }}>
                    {kpis.map(k => (
                      <div key={k.label} style={{ background: '#FFFFFF', border: '1px solid var(--ui-border)', borderRadius: 'var(--r-card)', padding: '16px 20px', boxShadow: NEU_SMALL }}>
                        <div style={{ fontSize: '24px', fontWeight: 700, color: k.color, fontFamily: 'var(--font-body)' }}>{k.value}</div>
                        <div style={{ fontSize: '12px', color: 'var(--ui-muted)', marginTop: '4px' }}>{k.label}</div>
                      </div>
                    ))}
                  </div>

                  {/* Filtres */}
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    {(['all', 'pending', 'approved', 'rejected'] as const).map(f => (
                      <button key={f} onClick={() => setEntreprisesFilter(f)}
                        className={(entreprisesFilter === f ? 'afrione-gradient' : '') + ' afrione-action'}
                        style={{
                          padding: '6px 16px', borderRadius: 'var(--r-pill)', fontSize: '12px', fontWeight: 600, cursor: 'pointer', border: 'none',
                          background: entreprisesFilter === f ? undefined : '#FFFFFF',
                          color: entreprisesFilter === f ? 'white' : 'var(--ui-muted)',
                          boxShadow: entreprisesFilter === f ? 'none' : NEU_SMALL,
                        }}>
                        {f === 'all' ? 'Toutes' : f === 'pending' ? 'En attente' : f === 'approved' ? 'Approuvées' : 'Rejetées'}
                      </button>
                    ))}
                  </div>

                  {/* Liste */}
                  {filtered.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '64px 20px', color: 'var(--ui-muted)' }}>
                      <p style={{ fontSize: '36px', marginBottom: '12px' }}><UiBuilding2 className="ui-glyph" aria-hidden="true" /></p>
                      <p style={{ fontSize: '15px', color: 'var(--ui-ink)', fontWeight: 600, marginBottom: '8px' }}>Aucune entreprise</p>
                      <p style={{ fontSize: '13px' }}>Les structures multi-artisans apparaîtront ici.</p>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                      {filtered.map(e => {
                        const artisans = e.artisan_pros || []
                        const isSelected = selectedEntreprise?.id === e.id
                        const kycColor = e.kyc_status === 'approved' ? '#1f6b3a' : e.kyc_status === 'rejected' ? '#b42318' : '#7a5200'
                        const kycBg = e.kyc_status === 'approved' ? 'rgba(31,107,58,0.08)' : e.kyc_status === 'rejected' ? 'rgba(180,35,24,0.08)' : 'rgba(201,168,76,0.08)'
                        return (
                          <div key={e.id} style={{ background: '#FFFFFF', border: '1px solid var(--ui-border)', borderRadius: 'var(--r-card)', overflow: 'hidden', boxShadow: NEU_SMALL }}>
                            {/* Header entreprise */}
                            <div style={{ padding: '16px 20px', display: 'flex', alignItems: 'center', gap: '14px', cursor: 'pointer' }} onClick={() => setSelectedEntreprise(isSelected ? null : e)}>
                              <div style={{ width: '44px', height: '44px', borderRadius: 'var(--r-control)', background: 'rgba(232,93,38,0.1)', border: '1px solid rgba(232,93,38,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, overflow: 'hidden' }}>
                                {e.logo_url
                                  ? <img src={e.logo_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                  : <span style={{ fontSize: '20px' }}><UiBuilding2 className="ui-glyph" aria-hidden="true" /></span>}
                              </div>
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                                  <span style={{ fontWeight: 700, fontSize: '15px', color: 'var(--ui-ink)' }}>{e.name}</span>
                                  <span style={{ fontSize: '12px', fontWeight: 700, padding: '2px 9px', borderRadius: 'var(--r-pill)', background: kycBg, color: kycColor, border: `1px solid color-mix(in srgb, ${kycColor} 20%, transparent)` }}>
                                    {e.kyc_status === 'approved' ? '✓ Approuvée' : e.kyc_status === 'rejected' ? '✗ Rejetée' : 'En attente'}
                                  </span>
                                  {e.is_active && <span style={{ fontSize: '12px', fontWeight: 700, padding: '2px 9px', borderRadius: 'var(--r-pill)', background: 'rgba(31,107,58,0.08)', color: 'var(--ok)', border: '1px solid rgba(31,107,58,0.2)' }}>● Active</span>}
                                </div>
                                <div style={{ fontSize: '12px', color: 'var(--ui-muted)', marginTop: '3px' }}>
                                  Admin : {e.users?.name || '—'} · {artisans.length} artisan{artisans.length !== 1 ? 's' : ''}
                                  {e.secteurs?.length > 0 && ` · ${e.secteurs.join(', ')}`}
                                </div>
                              </div>
                              <div style={{ display: 'flex', gap: '8px', flexShrink: 0 }}>
                                {e.kyc_status === 'pending' && (
                                  <>
                                    <button className="afrione-action" onClick={ev => { ev.stopPropagation(); approveEntreprise(e.id) }} style={{ padding: '7px 14px', background: 'rgba(31,107,58,0.1)', border: '1px solid rgba(31,107,58,0.3)', borderRadius: 'var(--r-control)', color: 'var(--ok)', fontWeight: 700, fontSize: '12px', cursor: 'pointer' }}>
                                      ✓ Approuver
                                    </button>
                                    <button className="afrione-action" onClick={ev => { ev.stopPropagation(); rejectEntreprise(e.id) }} style={{ padding: '7px 14px', background: 'rgba(180,35,24,0.06)', border: '1px solid rgba(180,35,24,0.2)', borderRadius: 'var(--r-control)', color: 'var(--danger)', fontWeight: 700, fontSize: '12px', cursor: 'pointer' }}>
                                      ✗ Rejeter
                                    </button>
                                  </>
                                )}
                                {e.kyc_status === 'approved' && (
                                  <button className="afrione-action" onClick={ev => { ev.stopPropagation(); rejectEntreprise(e.id) }} style={{ padding: '7px 14px', background: 'rgba(180,35,24,0.05)', border: '1px solid rgba(180,35,24,0.15)', borderRadius: 'var(--r-control)', color: 'var(--danger)', fontWeight: 600, fontSize: '12px', cursor: 'pointer' }}>
                                    Suspendre
                                  </button>
                                )}
                                {e.kyc_status === 'rejected' && (
                                  <button className="afrione-action" onClick={ev => { ev.stopPropagation(); approveEntreprise(e.id) }} style={{ padding: '7px 14px', background: 'rgba(31,107,58,0.08)', border: '1px solid rgba(31,107,58,0.25)', borderRadius: 'var(--r-control)', color: 'var(--ok)', fontWeight: 600, fontSize: '12px', cursor: 'pointer' }}>
                                    Réactiver
                                  </button>
                                )}
                                <span style={{ padding: '7px 8px', color: 'var(--ui-muted)', fontSize: '14px' }}>{isSelected ? '▲' : '▼'}</span>
                              </div>
                            </div>

                            {/* Détails dépliants */}
                            {isSelected && (
                              <div style={{ borderTop: '1px solid var(--ui-border)', padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '14px', background: 'var(--ui-canvas)' }}>
                                {/* Infos */}
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: '10px' }}>
                                  {[
                                    { label: 'Email', val: e.email || e.users?.email || '—' },
                                    { label: 'Téléphone', val: e.phone || '—' },
                                    { label: 'Inscrite le', val: new Date(e.created_at).toLocaleDateString('fr-FR') },
                                  ].map(item => (
                                    <div key={item.label} style={{ background: '#FFFFFF', borderRadius: 'var(--r-control)', padding: '10px 14px', border: '1px solid var(--ui-border)' }}>
                                      <div style={{ fontSize: '12px', color: 'var(--ui-muted)', marginBottom: '3px', fontFamily: 'var(--font-body)' }}>{item.label.toUpperCase()}</div>
                                      <div style={{ fontSize: '12px', color: 'var(--ui-ink)', fontWeight: 500 }}>{item.val}</div>
                                    </div>
                                  ))}
                                </div>
                                {e.description && (
                                  <div style={{ background: '#FFFFFF', borderRadius: 'var(--r-control)', padding: '10px 14px', border: '1px solid var(--ui-border)' }}>
                                    <div style={{ fontSize: '12px', color: 'var(--ui-muted)', marginBottom: '4px', fontFamily: 'var(--font-body)' }}>Description</div>
                                    <p style={{ fontSize: '12px', color: 'var(--ui-muted)', lineHeight: '1.6', margin: 0 }}>{e.description}</p>
                                  </div>
                                )}
                                {/* Équipe artisans */}
                                {artisans.length > 0 && (
                                  <div>
                                    <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--ui-muted)', fontFamily: 'var(--font-body)', marginBottom: '8px' }}>Équipe ({artisans.length} ARTISANS)</div>
                                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                                      {artisans.map((a: any) => (
                                        <div key={a.id} style={{ display: 'flex', alignItems: 'center', gap: '7px', padding: '6px 10px', background: '#FFFFFF', borderRadius: 'var(--r-control)', border: '1px solid var(--ui-border)' }}>
                                          <div style={{ width: '26px', height: '26px', borderRadius: 'var(--r-control)', background: 'rgba(232,93,38,0.08)', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', flexShrink: 0 }}>
                                            {a.users?.avatar_url ? <img src={a.users.avatar_url} style={{ width: '100%', height: '100%', objectFit: 'cover' }} alt="" /> : <span style={{ fontSize: '12px' }}><UiWrench className="ui-glyph" aria-hidden="true" /></span>}
                                          </div>
                                          <div>
                                            <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--ui-ink)' }}>{a.users?.name || metierDisplay(a.metier).label}</div>
                                            <div style={{ fontSize: '12px', color: 'var(--ui-muted)' }}>{metierDisplay(a.metier).label}</div>
                                          </div>
                                          <span style={{ fontSize: '12px', padding: '1px 7px', borderRadius: 'var(--r-control)', fontWeight: 700,
                                            background: a.kyc_status === 'approved' ? 'rgba(31,107,58,0.1)' : 'rgba(201,168,76,0.1)',
                                            color: a.kyc_status === 'approved' ? '#1f6b3a' : '#7a5200',
                                          }}>
                                            {a.kyc_status === 'approved' ? 'KYC ✓' : 'En attente'}
                                          </span>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                )}
                                {/* Lien espace entreprise */}
                                <div style={{ display: 'flex', gap: '8px', paddingTop: '4px' }}>
                                  <a href={`/entreprise-space/dashboard?id=${e.id}`} target="_blank" rel="noreferrer"
                                    
                                    style={{color: 'var(--accent-ink)', display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 14px', background: 'rgba(232,93,38,0.08)', border: '1px solid rgba(232,93,38,0.2)', borderRadius: 'var(--r-control)', fontSize: '12px', fontWeight: 600, textDecoration: 'none' }}>
                                    <ExternalLink size={12} /> Voir l'espace entreprise
                                  </a>
                                </div>
                              </div>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              )
            })()}

            {/* ===== UTILISATEURS ===== */}
            {tab === 'utilisateurs' && (() => {
              const ROLE_FILTERS: { id: 'all'|'client'|'artisan'|'admin'; label: string; color: string }[] = [
                { id: 'all',     label: `Tous (${users.length})`,                                    color: 'var(--ui-ink)' },
                { id: 'client',  label: `Clients (${users.filter(u => u.role === 'client').length})`,   color: 'var(--ok)' },
                { id: 'artisan', label: `Artisans (${users.filter(u => u.role === 'artisan').length})`,  color: 'var(--accent)' },
                { id: 'admin',   label: `Admins (${users.filter(u => u.role === 'admin').length})`,      color: 'var(--wait)' },
              ]

              const ROLE_STYLE: Record<string, { label: string; color: string; bg: string }> = {
                client:  { label: 'Client',  color: 'var(--ok)', bg: 'rgba(31,107,58,0.1)'   },
                artisan: { label: 'Artisan', color: 'var(--accent)', bg: 'rgba(232,93,38,0.1)'   },
                admin:   { label: 'Admin',   color: 'var(--wait)', bg: 'rgba(201,168,76,0.1)'  },
              }

              const shown = usersFilter === 'all' ? users : users.filter(u => u.role === usersFilter)

              return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
                    <h2 style={{ fontSize: '20px', fontWeight: 700, color: 'var(--ui-ink)', margin: 0 }}>Gestion des utilisateurs</h2>
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                      {ROLE_FILTERS.map(f => (
                        <button className="afrione-action" key={f.id} onClick={() => setUsersFilter(f.id)} style={{
                          padding: '6px 14px', borderRadius: 'var(--r-pill)', cursor: 'pointer', fontSize: '12px', fontWeight: 600,
                          border: usersFilter === f.id ? `1.5px solid ${f.color}` : '1.5px solid var(--ui-border)',
                          background: usersFilter === f.id ? `color-mix(in srgb, ${f.color} 8%, transparent)` : '#FFFFFF',
                          color: usersFilter === f.id ? f.color : 'var(--ui-muted)',
                          transition: 'all 0.15s',
                          boxShadow: usersFilter === f.id ? 'none' : NEU_SMALL,
                        }}>{f.label}</button>
                      ))}
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {shown.map(u => {
                      const rs = ROLE_STYLE[u.role] || ROLE_STYLE.client
                      const isAdmin   = u.role === 'admin'
                      const isArtisan = u.role === 'artisan'
                      const artisan   = u.artisan_pros?.[0]

                      return (
                        <div key={u.id} style={{
                          background: '#FFFFFF',
                          border: isAdmin ? '1px solid rgba(201,168,76,0.3)' : '1px solid var(--ui-border)',
                          borderRadius: 'var(--r-card)', padding: '16px 20px',
                          display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap',
                          boxShadow: NEU_SMALL,
                        }}>
                          {/* Avatar */}
                          <div style={{ width: '42px', height: '42px', borderRadius: 'var(--r-control)', overflow: 'hidden', background: `color-mix(in srgb, ${rs.color} 8%, transparent)`, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '16px' }}>
                            {u.avatar_url
                              ? <img src={u.avatar_url} style={{ width: '100%', height: '100%', objectFit: 'cover' }} alt="" />
                              : isAdmin ? '' : isArtisan ? '' : ''}
                          </div>

                          {/* Infos */}
                          <div style={{ flex: 1, minWidth: '200px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '3px', flexWrap: 'wrap' }}>
                              <span style={{ fontSize: '14px', fontWeight: 600, color: 'var(--ui-ink)' }}>{u.name}</span>
                              <span style={{ fontSize: '12px', padding: '2px 8px', borderRadius: 'var(--r-pill)', fontWeight: 700, background: rs.bg, color: rs.color }}>
                                {rs.label}
                              </span>
                              {artisan && (
                                <span style={{ fontSize: '12px', padding: '2px 8px', borderRadius: 'var(--r-pill)', background: 'var(--ui-canvas)', color: 'var(--ui-muted)', border: '1px solid var(--ui-border)' }}>
                                  {metierDisplay(artisan.metier).label}
                                </span>
                              )}
                            </div>
                            <div style={{ fontSize: '12px', color: 'var(--ui-muted)' }}>
                              {u.email || u.phone || '—'}
                              <span style={{ marginLeft: '8px', color: 'var(--ui-muted)' }}>
                                · Inscrit le {new Date(u.created_at).toLocaleDateString('fr-FR')}
                              </span>
                            </div>
                          </div>

                          {/* Actions de rôle */}
                          <div style={{ display: 'flex', gap: '6px', flexShrink: 0, flexWrap: 'wrap' }}>
                            {!isAdmin && (
                              <button className="afrione-action"
                                onClick={() => {
                                  if (confirm(`Promouvoir ${u.name} en Admin ? Il aura accès au panel admin.`)) setRole(u.id, 'admin')
                                }}
                                style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '7px 14px', borderRadius: 'var(--r-control)', cursor: 'pointer', fontSize: '12px', fontWeight: 600, background: 'rgba(201,168,76,0.1)', border: '1px solid rgba(201,168,76,0.25)', color: 'var(--wait)' }}
                              >
                                <ShieldCheck size={13} /> Promouvoir Admin
                              </button>
                            )}
                            {isAdmin && u.id !== adminId && (
                              <button className="afrione-action"
                                onClick={() => {
                                  if (confirm(`Rétrograder ${u.name} ? Il perdra l'accès au panel admin.`)) setRole(u.id, 'client')
                                }}
                                style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '7px 14px', borderRadius: 'var(--r-control)', cursor: 'pointer', fontSize: '12px', fontWeight: 600, background: 'rgba(180,35,24,0.06)', border: '1px solid rgba(180,35,24,0.2)', color: 'var(--danger)' }}
                              >
                                <UserX size={13} /> Rétrograder
                              </button>
                            )}
                            {isAdmin && u.id === adminId && (
                              <span style={{ fontSize: '12px', color: 'rgba(201,168,76,0.6)', padding: '7px 14px', fontStyle: 'italic' }}>Votre compte</span>
                            )}
                          </div>
                        </div>
                      )
                    })}
                    {shown.length === 0 && (
                      <p style={{ textAlign: 'center', color: 'var(--ui-muted)', padding: '48px' }}>Aucun utilisateur</p>
                    )}
                  </div>
                </div>
              )
            })()}

            {/* ===== QUESTIONNAIRES ===== */}
            {tab === 'questionnaire' && (() => {
              const pending  = questionnaires.filter(q => q.status === 'pending')
              const approved = questionnaires.filter(q => q.status === 'approved')
              const rejected = questionnaires.filter(q => q.status === 'rejected')
              const shown    = questionnaireFilter === 'pending' ? pending : questionnaireFilter === 'approved' ? approved : rejected

              const QFILTERS: { id: 'pending' | 'approved' | 'rejected'; label: string; count: number; color: string; bg: string }[] = [
                { id: 'pending',  label: 'En attente',  count: pending.length,  color: 'var(--wait)', bg: 'rgba(201,168,76,0.1)'  },
                { id: 'approved', label: 'Approuvés',   count: approved.length, color: 'var(--ok)', bg: 'rgba(31,107,58,0.1)'   },
                { id: 'rejected', label: 'Rejetés',     count: rejected.length, color: 'var(--danger)', bg: 'rgba(180,35,24,0.1)'   },
              ]

              const handleApprove = async (q: any) => {
                setQuestActing(q.id)
                await clientApi('/api/admin/questionnaire', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ action: 'approve', submissionId: q.id, adminEmail: adminName }),
                })
                setQuestionnaires(prev => prev.map(x => x.id === q.id ? { ...x, status: 'approved' } : x))
                flash('✓ Questionnaire approuvé — tarifs mis à jour')
                setQuestActing(null)
              }

              const handleReject = async (q: any) => {
                setQuestActing(q.id)
                const note = rejectNoteMap[q.id] || ''
                await clientApi('/api/admin/questionnaire', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ action: 'reject', submissionId: q.id, adminEmail: adminName, adminNotes: note }),
                })
                setQuestionnaires(prev => prev.map(x => x.id === q.id ? { ...x, status: 'rejected', admin_notes: note } : x))
                flash('Questionnaire rejeté')
                setQuestActing(null)
              }

              const transportLabel = (t: string) =>
                t === 'pied' ? 'À pied' : t === 'moto' ? 'Moto' : t === 'voiture' ? 'Voiture' : t

              return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                  {/* Header */}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
                    <h2 style={{ fontSize: '20px', fontWeight: 700, color: 'var(--ui-ink)', margin: 0 }}>
                      Questionnaires artisans
                    </h2>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      {QFILTERS.map(f => (
                        <button className="afrione-action" key={f.id} onClick={() => setQuestionnaireFilter(f.id)} style={{
                          display: 'flex', alignItems: 'center', gap: '6px',
                          padding: '6px 14px', borderRadius: 'var(--r-pill)', cursor: 'pointer',
                          border: questionnaireFilter === f.id ? `1.5px solid ${f.color}` : '1.5px solid var(--ui-border)',
                          background: questionnaireFilter === f.id ? f.bg : '#FFFFFF',
                          color: questionnaireFilter === f.id ? f.color : 'var(--ui-muted)',
                          fontSize: '12px', fontWeight: 600,
                          boxShadow: questionnaireFilter === f.id ? 'none' : NEU_SMALL,
                        }}>
                          {f.label}
                          <span style={{
                            minWidth: '18px', height: '18px', borderRadius: 'var(--r-control)', padding: '0 4px',
                            background: questionnaireFilter === f.id ? f.color : 'var(--ui-border)',
                            color: questionnaireFilter === f.id ? 'white' : 'var(--ui-muted)',
                            fontSize: '12px', fontWeight: 700,
                            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                          }}>{f.count}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Liste */}
                  {shown.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '64px 20px', color: 'var(--ui-muted)' }}>
                      <p style={{ fontSize: '40px', marginBottom: '12px' }}><UiFileText className="ui-glyph" aria-hidden="true" /></p>
                      <p style={{ fontSize: '15px', color: 'var(--ui-ink)', fontWeight: 600 }}>
                        {questionnaireFilter === 'pending' ? 'Aucun questionnaire en attente' : questionnaireFilter === 'approved' ? 'Aucun questionnaire approuvé' : 'Aucun questionnaire rejeté'}
                      </p>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                      {shown.map(q => {
                        const artisan = q.artisan_pros
                        const user    = artisan?.users
                        const isExpanded = expandedQuestionnaire === q.id
                        const statusColor = q.status === 'approved' ? '#1f6b3a' : q.status === 'rejected' ? '#b42318' : '#7a5200'
                        const statusBg    = q.status === 'approved' ? 'rgba(31,107,58,0.1)' : q.status === 'rejected' ? 'rgba(180,35,24,0.1)' : 'rgba(201,168,76,0.1)'
                        const materials: any[] = Array.isArray(q.materials_used) ? q.materials_used : []

                        return (
                          <div key={q.id} style={{ background: '#FFFFFF', border: '1px solid var(--ui-border)', borderRadius: 'var(--r-card)', overflow: 'hidden', boxShadow: NEU_SMALL }}>
                            {/* Row header */}
                            <div style={{ padding: '16px 20px', display: 'flex', alignItems: 'center', gap: '14px', cursor: 'pointer', flexWrap: 'wrap' }}
                              onClick={() => setExpandedQuestionnaire(isExpanded ? null : q.id)}>
                              {/* Avatar */}
                              <div style={{ width: '44px', height: '44px', borderRadius: 'var(--r-control)', background: 'rgba(232,93,38,0.1)', border: '1px solid rgba(232,93,38,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, fontSize: '20px', overflow: 'hidden' }}>
                                {user?.avatar_url ? <img src={user.avatar_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : ''}
                              </div>

                              {/* Info */}
                              <div style={{ flex: 1, minWidth: '160px' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '3px' }}>
                                  <span style={{ fontWeight: 700, fontSize: '14px', color: 'var(--ui-ink)' }}>{user?.name || '—'}</span>
                                  <span style={{ fontSize: '12px', padding: '2px 8px', borderRadius: 'var(--r-pill)', fontWeight: 700, background: statusBg, color: statusColor }}>
                                    {q.status === 'approved' ? '✓ Approuvé' : q.status === 'rejected' ? '✗ Rejeté' : 'En attente'}
                                  </span>
                                </div>
                                <div style={{ fontSize: '12px', color: 'var(--ui-muted)' }}>
                                  {artisan ? `$${metierDisplay(artisan.metier).label}` : '—'} · {q.experience_years || '—'} ans d'exp · Taux : <strong style={{ color: 'var(--ui-ink)' }}>{q.hourly_rate_declared ? q.hourly_rate_declared.toLocaleString() + ' FCFA/h' : '—'}</strong>
                                </div>
                                <div style={{ fontSize: '12px', color: 'var(--ui-muted)', marginTop: '2px' }}>
                                  Soumis le {new Date(q.submitted_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })}
                                </div>
                              </div>

                              {/* Quick actions for pending */}
                              {q.status === 'pending' && (
                                <div style={{ display: 'flex', gap: '8px', flexShrink: 0 }} onClick={e => e.stopPropagation()}>
                                  <button className="afrione-action"
                                    onClick={() => handleApprove(q)}
                                    disabled={questActing === q.id}
                                    style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 14px', background: 'rgba(31,107,58,0.1)', border: '1px solid rgba(31,107,58,0.3)', borderRadius: 'var(--r-control)', cursor: 'pointer', fontSize: '12px', fontWeight: 600, color: 'var(--ok)', opacity: questActing === q.id ? 0.5 : 1 }}>
                                    <CheckCircle size={13} /> Approuver
                                  </button>
                                  <button className="afrione-action"
                                    onClick={() => setExpandedQuestionnaire(isExpanded ? null : q.id)}
                                    style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 14px', background: 'rgba(180,35,24,0.06)', border: '1px solid rgba(180,35,24,0.2)', borderRadius: 'var(--r-control)', cursor: 'pointer', fontSize: '12px', fontWeight: 600, color: 'var(--danger)' }}>
                                    Rejeter…
                                  </button>
                                </div>
                              )}

                              <span style={{ color: 'var(--ui-muted)', fontSize: '16px', flexShrink: 0 }}>{isExpanded ? '▲' : '▼'}</span>
                            </div>

                            {/* Expanded details */}
                            {isExpanded && (
                              <div style={{ borderTop: '1px solid var(--ui-border)', padding: '20px', background: 'var(--ui-canvas)', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                                {/* Grid of details */}
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: '10px' }}>
                                  {[
                                    { label: 'CNI',               val: q.has_id_card ? '✓ Oui' : '✗ Non' },
                                    { label: 'Attestation',       val: q.has_training_cert ? '✓ Oui' : '✗ Non' },
                                    { label: 'Transport',         val: transportLabel(q.transport_moyen) || '—' },
                                    { label: 'Heures/jour',       val: q.daily_hours ? q.daily_hours + 'h' : '—' },
                                    { label: 'Revenus/jour',      val: q.daily_earnings ? q.daily_earnings.toLocaleString() + ' F' : '—' },
                                    { label: 'Taux horaire',      val: q.hourly_rate_declared ? q.hourly_rate_declared.toLocaleString() + ' F/h' : '—' },
                                    { label: 'Propre outillage',  val: q.has_own_tools ? '✓ Oui' : '✗ Non' },
                                    { label: 'Expérience',        val: q.experience_years ? q.experience_years + ' ans' : '—' },
                                  ].map(item => (
                                    <div key={item.label} style={{ background: '#FFFFFF', borderRadius: 'var(--r-control)', padding: '10px 14px', border: '1px solid var(--ui-border)' }}>
                                      <div style={{ fontSize: '12px', color: 'var(--ui-muted)', marginBottom: '3px', textTransform: 'none', letterSpacing: '0' }}>{item.label}</div>
                                      <div style={{ fontSize: '13px', color: 'var(--ui-ink)', fontWeight: 600 }}>{item.val}</div>
                                    </div>
                                  ))}
                                </div>

                                {/* Zones */}
                                {q.zones_travail?.length > 0 && (
                                  <div style={{ background: '#FFFFFF', borderRadius: 'var(--r-control)', padding: '12px 14px', border: '1px solid var(--ui-border)' }}>
                                    <div style={{ fontSize: '12px', color: 'var(--ui-muted)', marginBottom: '8px', textTransform: 'none', letterSpacing: '0' }}>Zones d'intervention</div>
                                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                                      {q.zones_travail.map((z: string) => (
                                        <span key={z} style={{ padding: '3px 10px', borderRadius: 'var(--r-pill)', background: 'rgba(232,93,38,0.08)', border: '1px solid rgba(232,93,38,0.2)', fontSize: '12px', color: 'var(--accent)' }}>{z}</span>
                                      ))}
                                    </div>
                                  </div>
                                )}

                                {/* Interventions */}
                                {q.intervention_types?.length > 0 && (
                                  <div style={{ background: '#FFFFFF', borderRadius: 'var(--r-control)', padding: '12px 14px', border: '1px solid var(--ui-border)' }}>
                                    <div style={{ fontSize: '12px', color: 'var(--ui-muted)', marginBottom: '8px', textTransform: 'none', letterSpacing: '0' }}>Types d'interventions</div>
                                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                                      {q.intervention_types.map((i: string) => (
                                        <span key={i} style={{ padding: '3px 10px', borderRadius: 'var(--r-pill)', background: 'var(--ui-canvas)', border: '1px solid var(--ui-border)', fontSize: '12px', color: 'var(--ui-muted)' }}>{i}</span>
                                      ))}
                                    </div>
                                  </div>
                                )}

                                {/* Outils */}
                                {q.tools_description && (
                                  <div style={{ background: '#FFFFFF', borderRadius: 'var(--r-control)', padding: '12px 14px', border: '1px solid var(--ui-border)' }}>
                                    <div style={{ fontSize: '12px', color: 'var(--ui-muted)', marginBottom: '4px', textTransform: 'none', letterSpacing: '0' }}>Outils déclarés</div>
                                    <p style={{ fontSize: '13px', color: 'var(--ui-ink)', margin: 0, lineHeight: '1.5' }}>{q.tools_description}</p>
                                  </div>
                                )}

                                {/* Matériaux */}
                                {materials.length > 0 && (
                                  <div style={{ background: '#FFFFFF', borderRadius: 'var(--r-control)', padding: '12px 14px', border: '1px solid var(--ui-border)' }}>
                                    <div style={{ fontSize: '12px', color: 'var(--ui-muted)', marginBottom: '8px', textTransform: 'none', letterSpacing: '0' }}>Matériaux déclarés ({materials.length})</div>
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                      {materials.map((m: any, i: number) => (
                                        <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '8px 10px', background: 'var(--ui-canvas)', borderRadius: 'var(--r-control)', border: '1px solid var(--ui-border)' }}>
                                          <div style={{ flex: 1, minWidth: 0 }}>
                                            <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--ui-ink)' }}>{m.name}</span>
                                            <span style={{ fontSize: '12px', color: 'var(--ui-muted)', marginLeft: '8px' }}>{m.category} · {m.unit}</span>
                                          </div>
                                          <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--accent)', whiteSpace: 'nowrap' }}>
                                            {m.price_fcfa?.toLocaleString()} F
                                          </span>
                                          <span style={{ fontSize: '12px', color: 'var(--ui-muted)' }}>×{m.qty_per_intervention}</span>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                )}

                                {/* Admin notes if rejected */}
                                {q.admin_notes && (
                                  <div style={{ padding: '10px 14px', background: 'rgba(180,35,24,0.04)', border: '1px solid rgba(180,35,24,0.15)', borderRadius: 'var(--r-control)', fontSize: '13px', color: 'var(--danger)', fontStyle: 'italic' }}>
                                    Note admin : {q.admin_notes}
                                  </div>
                                )}

                                {/* Actions */}
                                {q.status === 'pending' && (
                                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                    <div style={{ display: 'flex', gap: '10px' }}>
                                      <button className="afrione-action"
                                        onClick={() => handleApprove(q)}
                                        disabled={questActing === q.id}
                                        style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', padding: '12px', background: 'rgba(31,107,58,0.12)', border: '1px solid rgba(31,107,58,0.35)', borderRadius: 'var(--r-control)', cursor: 'pointer', fontWeight: 700, fontSize: '14px', color: 'var(--ok)', opacity: questActing === q.id ? 0.5 : 1 }}>
                                        <CheckCircle size={16} /> Approuver ✓
                                      </button>
                                    </div>
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                      <input className="afrione-field"
                                        value={rejectNoteMap[q.id] || ''}
                                        onChange={e => setRejectNoteMap(prev => ({ ...prev, [q.id]: e.target.value }))}
                                        placeholder="Note pour le rejet (optionnel)…"
                                        style={{ width: '100%', padding: '10px 12px', background: '#FFFFFF', border: '1px solid var(--ui-border)', borderRadius: 'var(--r-control)', fontSize: '13px', color: 'var(--ui-ink)', outline: 'none', boxSizing: 'border-box' }}
                                      />
                                      <button className="afrione-action"
                                        onClick={() => handleReject(q)}
                                        disabled={questActing === q.id}
                                        style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', padding: '10px', background: 'rgba(180,35,24,0.06)', border: '1px solid rgba(180,35,24,0.2)', borderRadius: 'var(--r-control)', cursor: 'pointer', fontWeight: 600, fontSize: '13px', color: 'var(--danger)', opacity: questActing === q.id ? 0.5 : 1 }}>
                                        Rejeter ce questionnaire
                                      </button>
                                    </div>
                                  </div>
                                )}

                                {q.status === 'approved' && (
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '12px 14px', background: 'rgba(31,107,58,0.06)', border: '1px solid rgba(31,107,58,0.2)', borderRadius: 'var(--r-control)' }}>
                                    <CheckCircle size={16} color="#1f6b3a" />
                                    <span style={{ fontSize: '13px', color: 'var(--ok)', fontWeight: 600 }}>
                                      Approuvé le {q.reviewed_at ? new Date(q.reviewed_at).toLocaleDateString('fr-FR') : '—'} par {q.reviewed_by || 'admin'}
                                    </span>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              )
            })()}
          </>
        )}
      </main>
    </div>
  )
}
