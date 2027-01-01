'use client'
export const dynamic = 'force-dynamic'
import { CheckCircle as UiCheckCircle, ClipboardList as UiClipboardList, CreditCard as UiCreditCard, Wrench as UiWrench } from 'lucide-react'
import { useState, useEffect } from 'react'
import Link from 'next/link'
import Journey from '@/components/journey/Journey'
import { Plus, ArrowRight, Zap, Calendar, User, Phone, MapPin, Save, Droplets, Paintbrush, Hammer, Ruler, Wind, Lock, LayoutGrid, Cpu, Wrench, Navigation, MessageCircle } from 'lucide-react'
import Navbar from '@/components/layout/Navbar'
import PageHeader from '@/components/layout/PageHeader'
import { supabase } from '@/lib/supabase'
import { useRouter } from 'next/navigation'
import { useIsMobile } from '@/hooks/useIsMobile'
import toast from 'react-hot-toast'

const QUARTIERS = ['Cocody','Plateau','Marcory','Treichville','Adjamé','Abobo','Yopougon','Koumassi','Port-Bouët','Attécoubé','Bingerville','Anyama']

const CATEGORY_ICON_MAP: Record<string, React.ElementType> = {
  'Plomberie': Droplets, 'Électricité': Zap, 'Peinture': Paintbrush,
  'Maçonnerie': Hammer, 'Menuiserie': Ruler, 'Climatisation': Wind,
  'Serrurerie': Lock, 'Carrelage': LayoutGrid, 'Diagnostic': Cpu,
}

const NEU_SHADOW = 'var(--ui-shadow-card)'
const NEU_SMALL  = 'var(--ui-shadow-soft)'

export default function DashboardPage() {
  const router = useRouter()
  const isMobile = useIsMobile()
  const [tab, setTab] = useState<'missions' | 'profil'>('missions')
  const [missionView, setMissionView] = useState<'active' | 'history'>('active')
  const [user, setUser] = useState<any>(null)
  const [missions, setMissions] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  // Profil éditable
  const [profileName, setProfileName] = useState('')
  const [profilePhone, setProfilePhone] = useState('')
  const [profileQuartier, setProfileQuartier] = useState('')
  const [savingProfile, setSavingProfile] = useState(false)

  useEffect(() => {
    let channel: any = null
    const init = async () => {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) { router.push('/auth?redirect=' + encodeURIComponent(window.location.pathname + window.location.search)); return }
      setUser(session.user)

      const [{ data: missionsData }, { data: userData }] = await Promise.all([
        supabase.from('missions').select('*, scheduled_at').eq('client_id', session.user.id).order('created_at', { ascending: false }),
        supabase.from('users').select('name, phone, quartier').eq('id', session.user.id).single(),
      ])

      setMissions(missionsData || [])
      if (userData) {
        setProfileName(userData.name || '')
        setProfilePhone(userData.phone || '')
        setProfileQuartier(userData.quartier || '')
      }
      setLoading(false)

      channel = supabase
        .channel(`dashboard-client-${session.user.id}`)
        .on('postgres_changes', {
          event: '*', schema: 'public', table: 'missions',
          filter: `client_id=eq.${session.user.id}`,
        }, payload => {
          if (payload.eventType === 'INSERT') setMissions(prev => [payload.new as any, ...prev])
          else if (payload.eventType === 'UPDATE') setMissions(prev => prev.map(m => m.id === (payload.new as any).id ? { ...m, ...payload.new } : m))
        })
        .subscribe()
    }
    init()
    return () => { if (channel) supabase.removeChannel(channel) }
  }, [])

  const saveProfile = async () => {
    if (!profileName.trim()) { toast.error('Le nom est requis'); return }
    setSavingProfile(true)
    const { error } = await supabase.from('users').update({
      name: profileName.trim(),
      phone: profilePhone.trim() || null,
      quartier: profileQuartier || null,
    }).eq('id', user.id)
    setSavingProfile(false)
    if (error) toast.error('Erreur: ' + error.message)
    else toast.success('Profil mis à jour !')
  }

  const userName = profileName || user?.user_metadata?.name || user?.email?.split('@')[0] || 'Utilisateur'
  const completed = missions.filter(m => m.status === 'completed')
  const activeMissions = missions.filter(m => !['completed', 'cancelled'].includes(m.status))
  const historyMissions = missions.filter(m => ['completed', 'cancelled'].includes(m.status))
  const totalSpent = completed.reduce((s: number, m: any) => s + (m.total_price || 0), 0)

  const statusConfig: Record<string, { label: string; color: string }> = {
    diagnostic:  { label: 'Diagnostic', color: 'var(--wait)' },
    matching:    { label: 'Nouvelle demande', color: 'var(--accent)' },
    negotiation: { label: 'En discussion', color: 'var(--wait)' },
    scheduled:   { label: 'Programmée', color: 'var(--wait)' },
    en_route:    { label: 'En route', color: 'var(--accent)' },
    payment:     { label: 'Paiement', color: 'var(--wait)' },
    en_cours:    { label: 'En cours', color: 'var(--ok)' },
    completed:   { label: 'Terminée', color: 'var(--ok)' },
    disputed:    { label: 'Litige', color: 'var(--danger)' },
    cancelled:   { label: 'Annulée', color: 'var(--ui-muted)' },
  }

  const scheduledMissions = missions.filter(m => m.status === 'scheduled' && m.scheduled_at)

  if (loading) return (
    <div className="min-h-screen" style={{background:'var(--ui-canvas)',display:'flex',alignItems:'center',justifyContent:'center'}}>
      <div style={{width:'40px',height:'40px',border:'4px solid rgba(232,93,38,0.2)',borderTop:'4px solid var(--accent)',borderRadius:'50%',animation:'spin 1s linear infinite'}} />
    </div>
  )

  return (
    <div className="min-h-screen" style={{background:'var(--ui-canvas)'}}>
      <Navbar />

      {/* ── Hero orange ── */}
      <PageHeader underNav width="narrow"
        title={`Bonjour ${(profileName || user?.user_metadata?.full_name || user?.user_metadata?.name || '').split(' ')[0]}`.trim()}
        subtitle="Suivez vos missions et gérez votre profil.">
        <Link href="/diagnostic" className="page-head__action"><Plus size={16} aria-hidden="true" /> Nouvelle demande</Link>
      </PageHeader>

      <div style={{padding:isMobile?'24px 12px 48px':'32px 16px 64px'}}>
        <div className="page-container" style={{maxWidth:'896px',position:'relative'}}>


          {/* Stats */}
          <dl className="figures">
            <div><dt>Missions</dt><dd>{missions.length}</dd></div>
            <div><dt>Terminées</dt><dd>{completed.length}</dd></div>
            <div><dt>Total dépensé</dt><dd>{totalSpent.toLocaleString('fr-FR')} FCFA</dd></div>
          </dl>

          {/* Tabs */}
          <div className="tabs" role="group" aria-label="Mon espace">
            {[
              { id: 'missions' as const, label: 'Mes missions' },
              { id: 'profil' as const, label: 'Mon profil' },
            ].map(t => (
              <button type="button" key={t.id} aria-pressed={tab === t.id} onClick={() => setTab(t.id)}>{t.label}</button>
            ))}
          </div>

          {/* ── ONGLET MISSIONS ── */}
          {tab === 'missions' && (
            <>
              {/* Agenda */}
              {scheduledMissions.length > 0 && (
                <div style={{marginBottom:'24px'}}>
                  <h2 className="h-sub" style={{marginBottom:'12px'}}>Prochaines interventions</h2>
                  <div style={{display:'flex',flexDirection:'column',gap:'10px'}}>
                    {scheduledMissions.map((m: any) => {
                      const d = new Date(m.scheduled_at)
                      const now = new Date()
                      const isToday = d.toDateString() === now.toDateString()
                      const isTomorrow = new Date(now.getTime() + 86400000).toDateString() === d.toDateString()
                      const diffDays = Math.ceil((d.getTime() - now.getTime()) / 86400000)
                      const timeStr = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
                      const dateLabel = isToday ? `Aujourd'hui à ${timeStr}`
                        : isTomorrow ? `Demain à ${timeStr}`
                        : `${d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })} à ${timeStr}`
                      return (
                        <div key={m.id} style={{background:'#FFFFFF',border:`1px solid ${isToday?'var(--accent)':'var(--ui-border)'}`,borderRadius:'var(--r-card)',padding:'16px',display:'flex',alignItems:'center',gap:'16px'}}>
                          <div style={{width:'56px',height:'56px',flexShrink:0,borderRadius:'var(--r-card)',background:isToday?'rgba(232,93,38,0.08)':'rgba(201,168,76,0.08)',display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center'}}>
                            <span style={{fontSize: '12px',fontWeight:700,color:isToday?'#cf450d':'#7a5200',textTransform: 'none',letterSpacing: '0'}}>{d.toLocaleDateString('fr-FR',{month:'short'})}</span>
                            <span style={{fontSize:'24px',fontWeight:700,color:'var(--ui-ink)',lineHeight:1}}>{d.getDate()}</span>
                          </div>
                          <div style={{flex:1,minWidth:0}}>
                            <div style={{fontWeight:700,fontSize:'14px',color:'var(--ui-ink)'}}>{m.category || 'Intervention'}</div>
                            <div style={{fontSize:'13px',fontWeight:600,color:isToday?'#cf450d':'#7a5200',marginTop:'2px'}}>{dateLabel}</div>
                            {!isToday && diffDays > 0 && <div style={{fontSize:'12px',color:'var(--ui-muted)',marginTop:'2px'}}>Dans {diffDays} jour{diffDays>1?'s':''}</div>}
                          </div>
                          <Link className="afrione-action" href={`/warroom/${m.id}`} style={{padding:'8px 14px',background: 'var(--accent)',color:'white',borderRadius:'var(--r-control)',fontSize:'12px',fontWeight:600,textDecoration:'none',flexShrink:0}}>
                            Voir
                          </Link>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              <section className="dashboard-missions card">
                <div className="dashboard-missions-header">
                  <h2 className="h-sub">Toutes mes missions</h2>
                  <Link href="/diagnostics" className="link-inline">Voir mes diagnostics</Link>
                </div>

                {isMobile && missions.length > 0 && (
                  <div role="group" aria-label="Afficher les missions" style={{ display: 'flex', gap: '8px', marginBottom: '16px' }}>
                    {([['active', 'En cours', activeMissions.length], ['history', 'Historique', historyMissions.length]] as const).map(([view, label, count]) => (
                      <button type="button" key={view} aria-pressed={missionView === view} onClick={() => setMissionView(view)} style={{ flex: 1, minHeight: '44px', borderRadius: 'var(--r-control)', border: '1px solid var(--ui-border)', background: missionView === view ? '#cf450d' : '#FFFFFF', color: missionView === view ? '#FFFFFF' : 'var(--ui-ink)', fontWeight: 700, fontSize: '13px' }}>
                        {label} ({count})
                      </button>
                    ))}
                  </div>
                )}
                {missions.length === 0 ? (
                  <div style={{padding:'4px 0 8px'}}>
                    <Journey
                      title="Votre première demande, pas à pas"
                      intro="Voici comment ça marche. Vous n’avez rien à comprendre d’avance : on vous guide à chaque étape."
                      steps={[
                        { id: 'describe', title: 'Décrire votre problème', help: 'Dites ce qui ne va pas, avec une photo si possible. L’assistant AfriOne estime le prix tout de suite.', state: 'current', href: '/diagnostic', cta: 'Décrire mon problème' },
                        { id: 'choose', title: 'Choisir un artisan', help: 'Vous voyez des artisans vérifiés, leurs avis et leur prix. Vous choisissez.', state: 'todo' },
                        { id: 'pay', title: 'Payer en toute sécurité', help: 'Votre argent est bloqué en séquestre. L’artisan n’est payé qu’une fois le travail validé.', state: 'todo' },
                        { id: 'work', title: 'L’artisan intervient', help: 'Vous suivez son arrivée en direct et vous échangez avec lui dans la discussion.', state: 'todo' },
                        { id: 'validate', title: 'Valider les travaux', help: 'Si tout est bon, vous validez : l’artisan est payé. Sinon, vous pouvez signaler un problème.', state: 'todo' },
                      ]}
                    />
                  </div>
                ) : (
                  <div style={{display:'flex',flexDirection:'column',gap:'12px'}}>
                    {isMobile && missionView === 'active' && activeMissions.length === 0 && <p style={{ color: 'var(--ui-muted)', padding: '12px 0' }}>Aucune mission en cours.</p>}
                    {(isMobile ? missionView === 'active' ? activeMissions : historyMissions : missions).map((m: any) => {
                      const isActive = ['negotiation','en_cours','payment','matching','en_route','scheduled'].includes(m.status)
                      const sc = statusConfig[m.status]
                      return (
                        <article key={m.id} className="dashboard-mission" data-active={isActive} data-status={m.status}>
                          <div className="dashboard-mission-icon">
                            {(() => { const Icon = CATEGORY_ICON_MAP[m.category] || Wrench; return <Icon size={20} aria-hidden="true" /> })()}
                          </div>
                          <div className="dashboard-mission-title">
                            <strong>{m.category || 'Mission'}</strong>
                            <time dateTime={m.created_at}>{new Date(m.created_at).toLocaleDateString('fr-FR')}</time>
                          </div>
                          <div className="dashboard-mission-meta">
                            <span className="dashboard-mission-status">{sc?.label || m.status}</span>
                            {m.status === 'en_route' && (
                              <Link href={`/suivi/${m.id}`} className="btn-primary dashboard-mission-link">
                                <Navigation size={12} /> Suivi GPS
                              </Link>
                            )}
                            {isActive && m.status !== 'en_route' && (
                              <Link href={`/warroom/${m.id}`} className="btn-primary dashboard-mission-link">
                                Ouvrir la discussion
                              </Link>
                            )}
                            {m.status === 'completed' && (
                              <Link className="afrione-action dashboard-mission-link" href={`/warroom/${m.id}`}>
                                 Donner mon avis
                              </Link>
                            )}
                            {m.status === 'disputed' && (
                              <Link className="afrione-action dashboard-mission-link" href={`/warroom/${m.id}`}>
                                 Litige
                              </Link>
                            )}
                            {m.total_price && <strong className="dashboard-mission-price">{Number(m.total_price).toLocaleString('fr-FR')} FCFA</strong>}
                          </div>
                        </article>
                      )
                    })}
                  </div>
                )}
              </section>
            </>
          )}

          {/* ── ONGLET PROFIL ── */}
          {tab === 'profil' && (
            <div style={{display:'flex',flexDirection:'column',gap:'16px'}}>
              <div style={{background:'#FFFFFF',boxShadow:NEU_SHADOW,borderRadius:'var(--r-card)',padding:'24px'}}>
                <h2 className="font-display" style={{fontSize:'18px',fontWeight:700,color:'var(--ui-ink)',marginBottom:'20px'}}>Mes informations</h2>

                <div style={{display:'flex',flexDirection:'column',gap:'16px'}}>
                  <div>
                    <label style={{fontSize:'13px',fontWeight:600,color:'var(--ui-muted)',display:'flex',alignItems:'center',gap:'6px',marginBottom:'8px'}}>
                      Nom complet
                    </label>
                    <input type="text" value={profileName} onChange={e => setProfileName(e.target.value)}
                      placeholder="Votre nom complet" className="input afrione-field" />
                  </div>

                  <div>
                    <label style={{fontSize:'13px',fontWeight:600,color:'var(--ui-muted)',display:'flex',alignItems:'center',gap:'6px',marginBottom:'8px'}}>
                      Téléphone
                    </label>
                    <div style={{display:'flex',alignItems:'center',border:'1.5px solid var(--ui-border)',borderRadius:'var(--r-control)',overflow:'hidden',background:'#FFFFFF'}}>
                      <span style={{padding:'14px 12px',borderRight:'1px solid var(--ui-border)',fontSize:'14px',color:'var(--ui-muted)',flexShrink:0}}> +225</span>
                      <input className="afrione-field" type="tel" value={profilePhone} onChange={e => setProfilePhone(e.target.value)}
                        placeholder="07 00 00 00 00" style={{flex:1,padding:'14px 12px',border:'none',outline:'none',fontSize:'15px',color:'var(--ui-ink)',background:'transparent'}} />
                    </div>
                  </div>

                  <div>
                    <label style={{fontSize:'13px',fontWeight:600,color:'var(--ui-muted)',display:'flex',alignItems:'center',gap:'6px',marginBottom:'8px'}}>
                      Quartier
                    </label>
                    <div style={{display:'flex',flexWrap:'wrap',gap:'8px'}}>
                      {QUARTIERS.map(q => (
                        <button className="afrione-action" key={q} onClick={() => setProfileQuartier(q === profileQuartier ? '' : q)} style={{
                          padding:'8px 14px',borderRadius:'var(--r-pill)',fontSize:'13px',fontWeight:500,cursor:'pointer',border:'none',transition:'all 0.15s',
                          background: profileQuartier === q ? '#cf450d' : 'var(--ui-canvas)',
                          color: profileQuartier === q ? '#FFFFFF' : 'var(--ui-muted)',
                          
                        }}>{q}</button>
                      ))}
                    </div>
                  </div>

                  <div style={{paddingTop:'8px',borderTop:'1px solid var(--ui-border)'}}>
                    <div style={{fontSize:'13px',color:'var(--ui-muted)',marginBottom:'12px'}}>
                      <strong style={{color:'var(--ui-ink)'}}>Email :</strong> {user?.email}
                      <span style={{marginLeft:'12px',fontSize: '12px',color: 'var(--ui-muted)',background:'var(--ui-canvas)',padding:'2px 8px',borderRadius:'var(--r-pill)'}}>non modifiable</span>
                    </div>
                  </div>

                  <button onClick={saveProfile} disabled={savingProfile} className={(savingProfile ? '' : 'btn-primary') + ' afrione-action'} style={{padding:'14px',background:savingProfile?'var(--ui-border)':undefined,color:'white',border:'none',borderRadius:'var(--r-control)',fontSize:'15px',fontWeight:700,cursor:savingProfile?'not-allowed':'pointer',display:'flex',alignItems:'center',justifyContent:'center',gap:'8px'}}>
                    {savingProfile ? <><div style={{width:'16px',height:'16px',border:'2px solid rgba(255,255,255,0.3)',borderTop:'2px solid white',borderRadius:'50%',animation:'spin 1s linear infinite'}} /> Sauvegarde…</> : <><Save size={16}/> Sauvegarder</>}
                  </button>
                </div>
              </div>

              <div style={{padding:'14px 16px',background:'rgba(232,93,38,0.05)',border:'1px solid rgba(232,93,38,0.15)',borderRadius:'var(--r-control)',fontSize:'13px',color:'var(--ui-muted)',lineHeight:'1.6'}}>
                 Ces informations sont partagées avec les artisans lors de vos missions pour faciliter la prise de contact.
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  )
}
