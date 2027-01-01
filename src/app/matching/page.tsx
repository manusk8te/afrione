'use client'
import {clientApi} from '@/lib/client-api'
import { Suspense, useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { useSearchParams, useRouter } from 'next/navigation'
import Navbar from '@/components/layout/Navbar'
import PageHeader from '@/components/layout/PageHeader'
import { ArrowLeft, Star, MapPin, Clock, CheckCircle, Zap, Shield, ChevronRight, Building2, Droplets, Paintbrush, Hammer, Ruler, Wind, Lock, LayoutGrid, Wrench } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { listMatchingArtisans } from '@/lib/artisan-matching'
import toast from 'react-hot-toast'

function MatchingContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const missionId = searchParams.get('mission')
  const preferredArtisan = searchParams.get('artisan')
  const category = searchParams.get('category') || 'Plomberie'
  const mode = searchParams.get('mode') === 'urgent' ? 'urgent' : 'standard'

  const [artisans, setArtisans] = useState<any[]>([])
  const [entreprises, setEntreprises] = useState<any[]>([])
  const [selected, setSelected] = useState<string | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const bookingKey = useRef<string | null>(null)
  const requestedQuartier = searchParams.get('quartier') || 'Cocody'
  const [missionQuartier, setMissionQuartier] = useState('Cocody')

  useEffect(() => {
    let active = true
    let refreshing = false
    const load = async () => {
      if (refreshing || !active) return
      refreshing = true
      try {
        const { data: { session } } = await supabase.auth.getSession()
        if (!session) {
          if (active) router.replace('/auth?redirect=' + encodeURIComponent(window.location.pathname + window.location.search))
          return
        }
        const { data: mission, error } = missionId
          ? await supabase.from('missions').select('category, quartier, is_test, status, artisan_id').eq('id', missionId).single()
          : { data: null, error: null }
        if (error) throw error
        if (missionId && mission?.artisan_id) {
          router.replace(`/warroom/${missionId}`)
          return
        }
        const resolvedCategory = mission?.category || category
        const quartier = mission?.quartier || requestedQuartier
        const isTest = mission?.is_test === true && session.user.app_metadata.afrione_test === true
        const [candidates, companies] = await Promise.all([
          listMatchingArtisans(supabase, { category: resolvedCategory, quartier, clientId: session.user.id, isTest, mode }),
          isTest ? Promise.resolve({ data: [] }) : supabase.from('entreprises')
            .select('id, name, description, banner_url, logo_url, secteurs, quartiers, artisan_pros(id)')
            .eq('kyc_status', 'approved').eq('is_active', true).contains('secteurs', [resolvedCategory]),
        ])
        const preferred = candidates.find(candidate => candidate.id === preferredArtisan)
        const shortlist = preferred ? [preferred, ...candidates.filter(candidate => candidate.id !== preferred.id)].slice(0, 3) : candidates.slice(0, 3)
        if (!active) return
        setArtisans(shortlist)
        setSelected(previous => shortlist.some(candidate => candidate.id === previous) ? previous : preferred?.id ?? null)
        setEntreprises(companies.data ?? [])
        setMissionQuartier(quartier)
        setLoadError(false)
      } catch {
        if (active) setLoadError(true)
      } finally {
        refreshing = false
        if (active) setLoading(false)
      }
    }
    const refreshVisible = () => { if (!document.hidden) void load() }
    bookingKey.current = null
    setSelected(null)
    setLoading(true)
    void load()
    const timer = window.setInterval(refreshVisible, 15_000)
    document.addEventListener('visibilitychange', refreshVisible)
    return () => {
      active = false
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', refreshVisible)
    }
  }, [category, missionId, mode, preferredArtisan, router, requestedQuartier])

  const confirm = async () => {
    if (!selected) return
    setConfirming(true)

    try {
      bookingKey.current ??= crypto.randomUUID()

      const response=await clientApi('/api/mission/workflow',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'request_provider',mission_id:missionId||undefined,request_id:bookingKey.current,artisan_id:selected,quartier:missionQuartier})})
      const result=await response.json()
      if(!response.ok)throw Error(result.error||'Sélection refusée')
      const targetMissionId=result.mission.id

      if (targetMissionId) router.push(`/warroom/${targetMissionId}`)
    } catch {
      toast.error('La sélection n’a pas pu être enregistrée. Réessayez.')
      setConfirming(false)
    }
  }

  const METIER_ICON_MAP: Record<string, React.ElementType> = {
    'Plomberie': Droplets, 'Électricité': Zap, 'Maçonnerie': Hammer,
    'Peinture': Paintbrush, 'Menuiserie': Ruler, 'Climatisation': Wind,
    'Serrurerie': Lock, 'Carrelage': LayoutGrid,
  }

  return (
    <div className="min-h-screen">
      <Navbar />

      <PageHeader underNav width="narrow" title="Artisans recommandés" subtitle="Jusqu’à trois artisans disponibles, classés selon votre besoin et votre quartier."
        back={{ href: missionId ? `/diagnostic?mission=${encodeURIComponent(missionId)}` : '/diagnostic', label: 'Mon diagnostic' }} />

      <div className="pb-16 px-4" style={{ paddingTop: '32px' }}>
        <div className="page-container" style={{ maxWidth: '896px', padding: 0 }}>

          {loading ? (
            <div style={{textAlign:'center',padding:'64px 0'}}>
              <div style={{width:'40px',height:'40px',border:'4px solid rgba(232,93,38,0.2)',borderTop:'4px solid var(--accent)',borderRadius:'50%',animation:'spin 1s linear infinite',margin:'0 auto 16px'}} />
              <p style={{color: 'var(--ui-muted)',fontSize:'14px'}}>Recherche des meilleurs artisans...</p>
            </div>
          ) : loadError && !artisans.length ? (
            <p role="alert">La recherche est momentanément indisponible. Elle reprendra automatiquement.</p>
          ) : artisans.length === 0 ? (
            <div className="card" style={{textAlign:'center',padding:'48px'}}>

              <h3 className="font-display" style={{fontSize:'20px',fontWeight:700,color:'var(--ui-ink)',marginBottom:'8px'}}>Aucun artisan disponible</h3>
              <p style={{color: 'var(--ui-muted)',fontSize:'14px',marginBottom:'24px'}}>La liste se met à jour automatiquement quand un artisan du métier devient disponible.</p>
              <Link href={missionId ? `/diagnostic?mission=${encodeURIComponent(missionId)}` : "/artisans"} className="btn-primary" style={{display:'inline-flex',alignItems:'center',gap:'8px'}}>
                {missionId ? 'Revenir au diagnostic' : 'Voir tous les artisans'}
              </Link>
            </div>
          ) : (
            <>
              <div className="space-y-4 mb-8">
                {artisans.map((a, idx) => (
                  <button className="afrione-action" key={a.id} onClick={() => setSelected(a.id)}
                    style={{
                      width:'100%',textAlign:'left',borderRadius:'var(--r-card)',padding:'24px',cursor:'pointer',transition:'all 0.2s',
                      border: selected === a.id ? '2px solid var(--accent)' : '2px solid #d5cdc5',
                      background: selected === a.id ? 'rgba(232,93,38,0.03)' : 'white',
                    }}>
                    <div style={{display:'flex',alignItems:'flex-start',gap:'16px'}}>
                      {/* Rang */}
                      <div style={{
                        width:'28px',height:'28px',borderRadius:'50%',display:'flex',alignItems:'center',justifyContent:'center',
                        fontSize:'12px',fontWeight:700,flexShrink:0,marginTop:'4px',
                        background: idx === 0 ? 'rgba(201,168,76,0.2)' : '#f7f6f4',
                        color: idx === 0 ? '#7a5200' : '#6b615a',
                      }}>{idx + 1}</div>

                      {/* Avatar */}
                      <div style={{width:'56px',height:'56px',borderRadius:'var(--r-card)',overflow:'hidden',flexShrink:0,background: 'var(--accent-tint)',display:'flex',alignItems:'center',justifyContent:'center'}}>
                        {a.users?.avatar_url
                          ? <img src={a.users.avatar_url} style={{width:'100%',height:'100%',objectFit:'cover'}} />
                          : (() => { const I = METIER_ICON_MAP[a.metier] || Wrench; return <I size={24} color='#cf450d' /> })()
                        }
                      </div>

                      <div style={{flex:1}}>
                        <div style={{display:'flex',alignItems:'flex-start',justifyContent:'space-between',gap:'8px',flexWrap:'wrap'}}>
                          <div>
                            <h3 className="font-display" style={{fontWeight:700,color:'var(--ui-ink)',fontSize:'16px'}}>{a.users?.name || a.metier || 'Artisan'}</h3>
                            <div style={{display:'flex',alignItems:'center',gap:'6px',fontSize:'13px',color: 'var(--ui-muted)',marginTop:'2px'}}>
                              <MapPin size={12} /> {a.users?.quartier || 'Abidjan'}
                            </div>
                          </div>
                        </div>

                        <div style={{display:'flex',flexWrap:'wrap',gap:'16px',marginTop:'12px'}}>
                          <div style={{display:'flex',alignItems:'center',gap:'4px',fontSize:'13px'}}>
                            <Star size={13} style={{color:'#C9A84C',fill:'#C9A84C'}} />
                            <span style={{fontWeight:600,color:'var(--ui-ink)'}}>{(a.rating_avg || 0).toFixed(1)}</span>
                            <span style={{color: 'var(--ui-muted)'}}>({a.rating_count || 0})</span>
                          </div>
                          <div style={{display:'flex',alignItems:'center',gap:'4px',fontSize:'13px',color: 'var(--ui-muted)'}}>
                            <CheckCircle size={13} /> {a.mission_count || 0} missions
                          </div>
                          <div style={{display:'flex',alignItems:'center',gap:'4px',fontSize:'13px',color: 'var(--ui-muted)'}}>
                            <Clock size={13} /> ~{a.response_time_min || 30} min
                          </div>
                        </div>

                        {a.specialties?.length > 0 && (
                          <div style={{display:'flex',flexWrap:'wrap',gap:'6px',marginTop:'10px'}}>
                            {a.specialties.slice(0,3).map((s: string) => (
                              <span key={s} style={{fontSize: '12px',background: 'var(--ui-canvas)',border:'1px solid #d5cdc5',padding:'3px 10px',borderRadius:'var(--r-pill)',color: 'var(--ui-muted)'}}>{s}</span>
                            ))}
                          </div>
                        )}

                        {idx === 0 && (
                          <div style={{display:'inline-flex',alignItems:'center',gap:'4px',marginTop:'10px',fontSize: '12px',color: 'var(--wait)',background:'rgba(201,168,76,0.1)',padding:'3px 10px',borderRadius:'var(--r-pill)',fontWeight:600}}>
                            Meilleur match
                          </div>
                        )}
                      </div>
                    </div>

                    {selected === a.id && (
                      <div className="afrione-gradient-text" style={{display:'flex',alignItems:'center',gap:'6px',marginTop:'16px',fontSize:'13px',fontWeight:500}}>
                        <CheckCircle size={14} /> Sélectionné
                      </div>
                    )}
                  </button>
                ))}
              </div>

              <div style={{display:'flex',alignItems:'flex-start',gap:'12px',background:'rgba(31,107,58,0.05)',border:'1px solid rgba(31,107,58,0.2)',borderRadius:'var(--r-control)',padding:'16px',marginBottom:'24px'}}>
                <Shield size={16} style={{color: 'var(--ok)',flexShrink:0,marginTop:'2px'}} />
                <p style={{fontSize:'13px',color: 'var(--ui-muted)'}}>Choisissez un artisan pour discuter du besoin. Le paiement Jèko s’ouvre après confirmation du devis.</p>
              </div>

              <div style={{ position: 'sticky', bottom: 0, zIndex: 12, padding: '12px 0 max(12px, env(safe-area-inset-bottom))', background: 'var(--ui-canvas)' }}>
              <button onClick={confirm} disabled={!selected || confirming} className="btn-primary afrione-action"
                style={{width:'100%',display:'flex',alignItems:'center',justifyContent:'center',gap:'8px',padding:'16px',fontSize:'15px',opacity: (!selected || confirming) ? 0.4 : 1}}>
                {confirming
                  ? <><div style={{width:'16px',height:'16px',border:'2px solid rgba(255,255,255,0.3)',borderTop:'2px solid white',borderRadius:'50%',animation:'spin 1s linear infinite'}} /> Connexion en cours...</>
                  : <><Zap size={18} /> {selected ? `Contacter ${artisans.find(artisan => artisan.id === selected)?.users?.name || "cet artisan"}` : "Sélectionnez un artisan"} <ChevronRight size={16} /></>
                }
              </button>
              </div>
            </>
          )}
          {/* Structures entreprises — si la mission peut nécessiter plusieurs corps */}
          {!loading && entreprises.length > 0 && (
            <div style={{marginBottom:'32px'}}>
              <div style={{display:'flex',alignItems:'center',gap:'8px',marginBottom:'12px'}}>
                <Building2 size={16} style={{color: 'var(--ui-muted)'}} />
                <span style={{fontSize:'13px',fontWeight:700,color:'var(--ui-ink)'}}>Structures professionnelles</span>
                <span style={{fontSize: '12px',color: 'var(--ui-muted)',background:'rgba(107,97,90,0.1)',border:'1px solid rgba(107,97,90,0.2)',padding:'2px 8px',borderRadius:'var(--r-control)'}}>multi-corps d'état</span>
              </div>
              <div className="space-y-3">
                {entreprises.map(e => (
                  <Link key={e.id} href={`/entreprise-space/dashboard?id=${e.id}`} style={{textDecoration:'none',display:'block'}}>
                    <div style={{borderRadius:'var(--r-card)',padding:'0',border:'2px solid rgba(107,97,90,0.25)',background:'rgba(107,97,90,0.03)',overflow:'hidden',transition:'all 0.2s'}}
                      onMouseEnter={el => { (el.currentTarget as HTMLElement).style.borderColor='#6b615a'; (el.currentTarget as HTMLElement).style.background='rgba(107,97,90,0.06)' }}
                      onMouseLeave={el => { (el.currentTarget as HTMLElement).style.borderColor='rgba(107,97,90,0.25)'; (el.currentTarget as HTMLElement).style.background='rgba(107,97,90,0.03)' }}>
                      {e.banner_url && (
                        <div style={{height:'80px',overflow:'hidden',background: 'var(--ui-ink)'}}>
                          <img src={e.banner_url} alt="" style={{width:'100%',height:'100%',objectFit:'cover',opacity:0.7}} />
                        </div>
                      )}
                      <div style={{padding:'16px 20px',display:'flex',alignItems:'center',justifyContent:'space-between',gap:'12px'}}>
                        <div style={{flex:1,minWidth:0}}>
                          <div style={{display:'flex',alignItems:'center',gap:'8px',marginBottom:'4px'}}>
                            <Building2 size={14} style={{color: 'var(--ui-muted)',flexShrink:0}} />
                            <span style={{fontWeight:700,fontSize:'15px',color:'var(--ui-ink)'}}>{e.name}</span>
                          </div>
                          {e.description && (
                            <p style={{fontSize:'12px',color: 'var(--ui-muted)',margin:'0 0 8px',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{e.description}</p>
                          )}
                          <div style={{display:'flex',flexWrap:'wrap',gap:'6px'}}>
                            {(e.secteurs||[]).slice(0,4).map((s: string) => (
                              <span key={s} style={{fontSize: '12px',background:'rgba(107,97,90,0.1)',border:'1px solid rgba(107,97,90,0.2)',padding:'2px 8px',borderRadius:'var(--r-control)',color: 'var(--ui-muted)',fontWeight:500}}>{s}</span>
                            ))}
                          </div>
                        </div>
                        <div style={{textAlign:'right',flexShrink:0}}>
                          <div style={{fontSize:'13px',fontWeight:700,color:'var(--ui-ink)'}}>{(e.artisan_pros||[]).length} artisan{(e.artisan_pros||[]).length !== 1 ? 's' : ''}</div>
                          <div style={{fontSize: '12px',color: 'var(--ui-muted)',marginTop:'2px'}}>dans l'équipe</div>
                          <div style={{display:'flex',alignItems:'center',gap:'4px',marginTop:'8px',fontSize:'12px',color: 'var(--ui-muted)',fontWeight:600}}>
                            Voir l'espace <ChevronRight size={12} />
                          </div>
                        </div>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
              <div style={{height:'1px',background:'#d5cdc5',margin:'24px 0'}} />
            </div>
          )}

        </div>
      </div>
    </div>
  )
}

export default function MatchingPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center">
        <div style={{width:'40px',height:'40px',border:'4px solid rgba(232,93,38,0.2)',borderTop:'4px solid var(--accent)',borderRadius:'50%',animation:'spin 1s linear infinite'}} />
      </div>
    }>
      <MatchingContent />
    </Suspense>
  )
}
