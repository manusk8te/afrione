'use client'
export const dynamic = 'force-dynamic'
import { CheckCircle as UiCheckCircle, ClipboardList as UiClipboardList, CreditCard as UiCreditCard, Wrench as UiWrench } from 'lucide-react'
import { useState, useEffect, Suspense } from 'react'
import Link from 'next/link'
import Journey from '@/components/journey/Journey'
import { Plus, ArrowRight, Zap, Calendar, User, Phone, MapPin, Save, Droplets, Paintbrush, Hammer, Ruler, Wind, Lock, LayoutGrid, Cpu, Wrench, Navigation, MessageCircle } from 'lucide-react'
import Navbar from '@/components/layout/Navbar'
import { supabase } from '@/lib/supabase'
import { useRouter, useSearchParams } from 'next/navigation'
import { useIsMobile } from '@/hooks/useIsMobile'
import toast from 'react-hot-toast'
import { missionLabel, missionAction } from '@/lib/client-navigation'

const QUARTIERS = ['Cocody','Plateau','Marcory','Treichville','Adjamé','Abobo','Yopougon','Koumassi','Port-Bouët','Attécoubé','Bingerville','Anyama']

const CATEGORY_ICON_MAP: Record<string, React.ElementType> = {
  'Plomberie': Droplets, 'Électricité': Zap, 'Peinture': Paintbrush,
  'Maçonnerie': Hammer, 'Menuiserie': Ruler, 'Climatisation': Wind,
  'Serrurerie': Lock, 'Carrelage': LayoutGrid, 'Diagnostic': Cpu,
}

const NEU_SHADOW = 'var(--ui-shadow-card)'
const NEU_SMALL  = 'var(--ui-shadow-soft)'

export default function DashboardPage() { return <Suspense fallback={<div className="ux-empty" role="status">Chargement…</div>}><DashboardContent /></Suspense> }

function DashboardContent() {
  const router = useRouter()
  const isMobile = useIsMobile()
  const params = useSearchParams()
  const tab = params.get('tab') === 'profil' ? 'profil' : 'missions'
  const [missionView, setMissionView] = useState<'active' | 'history'>('active')
  const [user, setUser] = useState<any>(null)
  const [missions, setMissions] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [missionError, setMissionError] = useState(false)

  // Profil éditable
  const [profileName, setProfileName] = useState('')
  const [profilePhone, setProfilePhone] = useState('')
  const [profileQuartier, setProfileQuartier] = useState('')
  const [savingProfile, setSavingProfile] = useState(false)

  useEffect(() => {
    let channel: any = null
    const init = async () => {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) { router.push('/auth?redirect='+encodeURIComponent(window.location.pathname+window.location.search)); return }
      setUser(session.user)

      const [{ data: missionsData, error: missionsError }, { data: userData }] = await Promise.all([
        supabase.from('missions').select('*, scheduled_at').eq('client_id', session.user.id).order('created_at', { ascending: false }),
        supabase.from('users').select('name, phone, quartier').eq('id', session.user.id).single(),
      ])

      setMissions(missionsData || [])
      setMissionError(!!missionsError)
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
  const totalSpent = completed.reduce((s: number, m: any) => s + (Number(m.total_price) || 0), 0)

  const scheduledMissions = missions.filter(m => m.status === 'scheduled' && m.scheduled_at)

  if (loading) return (
    <div className="min-h-screen" style={{background:'var(--ui-canvas)',display:'flex',alignItems:'center',justifyContent:'center'}}>
      <div style={{width:'40px',height:'40px',border:'4px solid rgba(232,93,38,0.2)',borderTop:'4px solid #E85D26',borderRadius:'50%',animation:'spin 1s linear infinite'}} />
    </div>
  )

  return (
    <div className="min-h-screen" style={{background:'var(--ui-canvas)'}}>
      <Navbar />

      {/* ── Hero orange ── */}
      <section className="afrione-gradient" style={{ position: 'relative', overflow: 'hidden', minHeight: isMobile ? '160px' : '200px', display: 'flex', alignItems: 'center' }}>
        {/* Floating white squares */}
        <div className="page-container" style={{ position: 'relative', zIndex: 10, padding: isMobile ? '76px 16px 20px' : '92px 32px 28px', maxWidth: '896px', width: '100%' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
            <div>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', background: 'rgba(255,255,255,0.15)', backdropFilter: 'blur(10px)', border: '1px solid rgba(255,255,255,0.28)', borderRadius: '20px', padding: '5px 14px', marginBottom: '14px' }}>
                <span style={{ fontSize: '10px', fontWeight: 700, color: 'white', letterSpacing: '0.12em', fontFamily: 'var(--font-body)' }}>MON ESPACE</span>
              </div>
              <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 'clamp(24px, 4vw, 38px)', fontWeight: 800, color: 'white', margin: '0 0 8px' }}>
                Bonjour {user?.user_metadata?.name?.split(' ')[0] || ''}
              </h1>
              <p style={{ color: 'rgba(255,255,255,0.82)', fontSize: '14px', margin: 0 }}>Suivez vos missions et gérez votre profil</p>
            </div>
            <Link className="afrione-action" href="/diagnostic" style={{ display: 'flex', alignItems: 'center', gap: '8px', background: 'rgba(255,255,255,0.18)', backdropFilter: 'blur(10px)', border: '1px solid rgba(255,255,255,0.32)', borderRadius: '12px', padding: '10px 20px', color: 'white', fontWeight: 700, fontSize: '14px', textDecoration: 'none', flexShrink: 0 }}>
              <Plus size={16} /> Nouvelle mission
            </Link>
          </div>
        </div>
      </section>

      <div style={{padding:isMobile?'24px 12px 48px':'32px 16px 64px'}}>
        <div className="page-container" style={{maxWidth:'896px',position:'relative'}}>


          {/* Stats */}
          {!missionError&&<div className="dashboard-summary">
            {[
              { label: 'Missions totales', value: missions.length, icon: <UiClipboardList className="ui-glyph" aria-hidden="true" /> },
              { label: 'Missions terminées', value: completed.length, icon: <UiCheckCircle className="ui-glyph" aria-hidden="true" /> },
              { label: 'Valeur des missions terminées', value: totalSpent > 0 ? `${totalSpent.toLocaleString()} FCFA` : '0 FCFA', icon: <UiCreditCard className="ui-glyph" aria-hidden="true" /> },
            ].map(s => (
              <div key={s.label} className="card dashboard-summary-card">
                <div className="dashboard-summary-icon">{s.icon}</div>
                <div className="font-display dashboard-summary-value">{s.value}</div>
                <div className="dashboard-summary-label">{s.label}</div>
              </div>
            ))}
          </div>}

          {/* Tabs */}
          <div style={{display:'flex',background:'#FFFFFF',boxShadow:NEU_SHADOW,borderRadius:'16px',padding:'4px',marginBottom:'20px',gap:'4px'}}>
            {[
              { id: 'missions' as const, label: 'Mes missions' },
              { id: 'profil' as const, label: 'Mon profil' },
            ].map(t => (
              <button className="afrione-action" key={t.id} aria-pressed={tab === t.id} onClick={() => router.replace(t.id === 'profil' ? '/dashboard?tab=profil' : '/dashboard', { scroll: false })} style={{
                flex:1,padding:'10px',borderRadius:'12px',border:'none',cursor:'pointer',
                fontSize:'14px',fontWeight:600,transition:'all 0.2s',
                background: tab === t.id ? '#E85D26' : 'transparent',
                color: tab === t.id ? '#FFFFFF' : 'var(--ui-muted)',
                boxShadow: tab === t.id ? '0 4px 12px rgba(232,93,38,0.3)' : 'none',
              }}>
                {t.label}
              </button>
            ))}
          </div>

          {/* ── ONGLET MISSIONS ── */}
          {tab === 'missions' && (
            <>
              {/* Agenda */}
              {scheduledMissions.length > 0 && (
                <div style={{marginBottom:'24px'}}>
                  <div style={{display:'flex',alignItems:'center',gap:'8px',marginBottom:'12px'}}>
                    <Calendar size={16} color="#C9A84C" />
                    <h2 className="font-display" style={{fontSize:'18px',fontWeight:700,color:'var(--ui-ink)'}}>Prochaines interventions</h2>
                  </div>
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
                        <div key={m.id} style={{background:'#FFFFFF',border:`2px solid ${isToday?'#E85D26':'rgba(201,168,76,0.4)'}`,borderRadius:'16px',padding:'16px',display:'flex',alignItems:'center',gap:'16px',boxShadow:NEU_SMALL}}>
                          <div style={{width:'56px',height:'56px',flexShrink:0,borderRadius:'14px',background:isToday?'rgba(232,93,38,0.08)':'rgba(201,168,76,0.08)',display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center'}}>
                            <span style={{fontSize:'10px',fontWeight:700,color:isToday?'#E85D26':'#C9A84C',textTransform:'uppercase',letterSpacing:'0.05em'}}>{d.toLocaleDateString('fr-FR',{month:'short'})}</span>
                            <span style={{fontSize:'24px',fontWeight:800,color:'var(--ui-ink)',lineHeight:1}}>{d.getDate()}</span>
                          </div>
                          <div style={{flex:1,minWidth:0}}>
                            <div style={{fontWeight:700,fontSize:'14px',color:'var(--ui-ink)'}}>{m.category || 'Intervention'}</div>
                            <div style={{fontSize:'13px',fontWeight:600,color:isToday?'#E85D26':'#C9A84C',marginTop:'2px'}}>{dateLabel}</div>
                            {!isToday && diffDays > 0 && <div style={{fontSize:'12px',color:'var(--ui-muted)',marginTop:'2px'}}>Dans {diffDays} jour{diffDays>1?'s':''}</div>}
                          </div>
                          <Link className="afrione-action" href={`/warroom/${m.id}`} style={{padding:'8px 14px',background:'#E85D26',color:'white',borderRadius:'10px',fontSize:'12px',fontWeight:600,textDecoration:'none',flexShrink:0,boxShadow:'0 4px 12px rgba(232,93,38,0.3)'}}>
                            Voir →
                          </Link>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              <section className="dashboard-missions card">
                <div className="dashboard-missions-header">
                  <h2 className="font-display" style={{fontSize:'20px',fontWeight:700,color:'var(--ui-ink)'}}>Mes missions</h2>
                  <div style={{display:'flex',alignItems:'center',gap:'16px'}}>
                    <Link href="/diagnostics" style={{fontSize:'14px',fontWeight:600,color:'#9a3412',textDecoration:'none'}}>
                      Mes diagnostics
                    </Link>
                    <Link href="/diagnostic" className="afrione-gradient-text" style={{fontSize:'14px',textDecoration:'none',display:'flex',alignItems:'center',gap:'4px'}}>
                      + Nouvelle <ArrowRight size={14} />
                    </Link>
                  </div>
                </div>

                {missions.length > 0 && (
                  <div role="group" aria-label="Afficher les missions" style={{ display: 'flex', gap: '8px', marginBottom: '16px' }}>
                    {([['active', 'En cours', activeMissions.length], ['history', 'Historique', historyMissions.length]] as const).map(([view, label, count]) => (
                      <button type="button" key={view} aria-pressed={missionView === view} onClick={() => setMissionView(view)} style={{ flex: 1, minHeight: '44px', borderRadius: '10px', border: '1px solid var(--ui-border)', background: missionView === view ? '#E85D26' : '#FFFFFF', color: missionView === view ? '#FFFFFF' : 'var(--ui-ink)', fontWeight: 700, fontSize: '13px' }}>
                        {label} ({count})
                      </button>
                    ))}
                  </div>
                )}
                {missionError ? <div className="ux-empty" role="alert"><p>Vos missions n’ont pas pu être chargées.</p><button className="ux-primary" onClick={()=>window.location.reload()}>Réessayer</button></div> : missions.length === 0 ? (
                  <div style={{padding:'4px 0 8px'}}>
                    <Journey
                      title="Votre première demande, pas à pas"
                      intro="Voici comment ça marche. Vous n’avez rien à comprendre d’avance : on vous guide à chaque étape."
                      steps={[
                        { id: 'describe', title: 'Décrire votre problème', help: 'Dites ce qui ne va pas, avec une photo si possible. L’assistant AfriOne vous aide à qualifier le besoin.', state: 'current', href: '/diagnostic', cta: 'Décrire mon problème' },
                        { id: 'choose', title: 'Choisir un artisan', help: 'Vous voyez des artisans vérifiés, leurs avis et leur prix. Vous choisissez.', state: 'todo' },
                        { id: 'pay', title: 'Vérifier le devis et le paiement', help: 'Consultez le devis et les options de paiement affichées avant de confirmer.', state: 'todo' },
                        { id: 'work', title: 'L’artisan intervient', help: 'Vous suivez son arrivée en direct et vous échangez avec lui dans la discussion.', state: 'todo' },
                        { id: 'validate', title: 'Valider les travaux', help: 'Vérifiez les travaux et confirmez la fin de la mission, ou signalez un problème.', state: 'todo' },
                      ]}
                    />
                  </div>
                ) : (
                  <div style={{display:'flex',flexDirection:'column',gap:'12px'}}>
                    {(missionView === 'active' ? activeMissions : historyMissions).length === 0 && <p style={{ color: 'var(--ui-muted)', padding: '12px 0' }}>{missionView === 'active' ? 'Aucune mission en cours.' : 'Aucune mission terminée ou annulée.'}</p>}
                    {(missionView === 'active' ? activeMissions : historyMissions).map((m: any) => {
                      const isActive = !['completed','cancelled'].includes(m.status)
                      const action = missionAction(m)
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
                            <span className="dashboard-mission-status">{missionLabel(m.status)}</span>
                            <Link href={action.href} className="ux-outline dashboard-mission-link">{action.label} <ArrowRight size={14} aria-hidden="true" /></Link>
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
              <div style={{background:'#FFFFFF',boxShadow:NEU_SHADOW,borderRadius:'20px',padding:'24px'}}>
                <h2 className="font-display" style={{fontSize:'18px',fontWeight:700,color:'var(--ui-ink)',marginBottom:'20px'}}>Mes informations</h2>

                <div style={{display:'flex',flexDirection:'column',gap:'16px'}}>
                  <div>
                    <label style={{fontSize:'13px',fontWeight:600,color:'var(--ui-muted)',display:'flex',alignItems:'center',gap:'6px',marginBottom:'8px'}}>
                      <User size={13}/> NOM COMPLET
                    </label>
                    <input type="text" value={profileName} onChange={e => setProfileName(e.target.value)}
                      placeholder="Votre nom complet" className="input afrione-field" />
                  </div>

                  <div>
                    <label style={{fontSize:'13px',fontWeight:600,color:'var(--ui-muted)',display:'flex',alignItems:'center',gap:'6px',marginBottom:'8px'}}>
                      <Phone size={13}/> TÉLÉPHONE
                    </label>
                    <div style={{display:'flex',alignItems:'center',border:'1.5px solid var(--ui-border)',borderRadius:'12px',overflow:'hidden',background:'#FFFFFF'}}>
                      <span style={{padding:'14px 12px',borderRight:'1px solid var(--ui-border)',fontSize:'14px',color:'var(--ui-muted)',flexShrink:0}}> +225</span>
                      <input className="afrione-field" type="tel" value={profilePhone} onChange={e => setProfilePhone(e.target.value)}
                        placeholder="07 00 00 00 00" style={{flex:1,padding:'14px 12px',border:'none',outline:'none',fontSize:'15px',color:'var(--ui-ink)',background:'transparent'}} />
                    </div>
                  </div>

                  <div>
                    <label style={{fontSize:'13px',fontWeight:600,color:'var(--ui-muted)',display:'flex',alignItems:'center',gap:'6px',marginBottom:'8px'}}>
                      <MapPin size={13}/> QUARTIER
                    </label>
                    <div style={{display:'flex',flexWrap:'wrap',gap:'8px'}}>
                      {QUARTIERS.map(q => (
                        <button className="afrione-action" key={q} onClick={() => setProfileQuartier(q === profileQuartier ? '' : q)} style={{
                          padding:'8px 14px',borderRadius:'20px',fontSize:'13px',fontWeight:500,cursor:'pointer',border:'none',transition:'all 0.15s',
                          background: profileQuartier === q ? '#E85D26' : 'var(--ui-canvas)',
                          color: profileQuartier === q ? '#FFFFFF' : 'var(--ui-muted)',
                          boxShadow: profileQuartier === q ? '0 4px 12px rgba(232,93,38,0.3)' : NEU_SMALL,
                        }}>{q}</button>
                      ))}
                    </div>
                  </div>

                  <div style={{paddingTop:'8px',borderTop:'1px solid var(--ui-border)'}}>
                    <div style={{fontSize:'13px',color:'var(--ui-muted)',marginBottom:'12px'}}>
                      <strong style={{color:'var(--ui-ink)'}}>Email :</strong> {user?.email}
                      <span style={{marginLeft:'12px',fontSize:'11px',color:'#8B95A5',background:'var(--ui-canvas)',padding:'2px 8px',borderRadius:'20px'}}>non modifiable</span>
                    </div>
                  </div>

                  <button onClick={saveProfile} disabled={savingProfile} className={(savingProfile ? '' : 'btn-primary') + ' afrione-action'} style={{padding:'14px',background:savingProfile?'var(--ui-border)':undefined,color:'white',border:'none',borderRadius:'12px',fontSize:'15px',fontWeight:700,cursor:savingProfile?'not-allowed':'pointer',display:'flex',alignItems:'center',justifyContent:'center',gap:'8px'}}>
                    {savingProfile ? <><div style={{width:'16px',height:'16px',border:'2px solid rgba(255,255,255,0.3)',borderTop:'2px solid white',borderRadius:'50%',animation:'spin 1s linear infinite'}} /> Sauvegarde…</> : <><Save size={16}/> Sauvegarder</>}
                  </button>
                </div>
              </div>

              <div style={{padding:'14px 16px',background:'rgba(232,93,38,0.05)',border:'1px solid rgba(232,93,38,0.15)',borderRadius:'12px',fontSize:'13px',color:'var(--ui-muted)',lineHeight:'1.6'}}>
                 Ces informations sont partagées avec les artisans lors de vos missions pour faciliter la prise de contact.
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  )
}
