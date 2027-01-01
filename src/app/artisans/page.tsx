'use client'
import { Search as UiSearch } from 'lucide-react'
import { Suspense, useState, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import Navbar from '@/components/layout/Navbar'
import { Search, Star, MapPin, Clock, Building2, Droplets, Zap, Paintbrush, Hammer, Ruler, Wind, Lock, LayoutGrid, Wrench } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useIsMobile } from '@/hooks/useIsMobile'

const METIERS = ['Tous', 'Plomberie', 'Électricité', 'Peinture', 'Maçonnerie', 'Menuiserie', 'Climatisation', 'Serrurerie', 'Carrelage', 'Chauffeur', 'Ménage', 'Cuisine', 'Coiffure']
const METIER_ICON_MAP: Record<string, React.ElementType> = {
  'Plomberie': Droplets, 'Électricité': Zap, 'Peinture': Paintbrush,
  'Maçonnerie': Hammer, 'Menuiserie': Ruler, 'Climatisation': Wind,
  'Serrurerie': Lock, 'Carrelage': LayoutGrid,
}

const NEU_SHADOW = 'var(--ui-shadow-card)'
const NEU_HOVER  = 'var(--ui-shadow-card)'
const NEU_SMALL  = 'var(--ui-shadow-soft)'

function normalizeMetier(value: string | null | undefined) {
  return (value ?? '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
}

export default function ArtisansPage() {
  return (
    <Suspense fallback={<p role="status">Chargement de l’annuaire…</p>}>
      <ArtisansDirectory />
    </Suspense>
  )
}

function ArtisansDirectory() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const isMobile = useIsMobile()
  const [artisans, setArtisans] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [loadError, setLoadError] = useState(false)
  const requestedMetier = normalizeMetier(searchParams.get('metier'))
  const metier = METIERS.find(option => normalizeMetier(option) === requestedMetier) ?? 'Tous'

  function selectMetier(value: string) {
    if (value === metier) return
    const params = new URLSearchParams(searchParams.toString())
    if (value === 'Tous') params.delete('metier')
    else params.set('metier', value)
    const query = params.toString()
    router.push(query ? `/artisans?${query}` : '/artisans', { scroll: false })
  }

  useEffect(() => {
    const fetchArtisans = async () => {
      const { data: { session } } = await supabase.auth.getSession()
      const [directory, demos] = await Promise.all([
        supabase
          .from('artisan_pros')
          .select(`*, users!artisan_pros_user_id_fkey(name, quartier, avatar_url), entreprises(id, name)`)
          .eq('kyc_status', 'approved')
          .eq('is_test', false)
          .order('rating_avg', { ascending: false }),
        session?.user.app_metadata.afrione_test === true ? supabase.rpc('list_demo_artisans') : Promise.resolve({ data: [] }),
      ])

      if (directory.error) setLoadError(true)
      else setArtisans([...(directory.data ?? []), ...(demos.data ?? [])])
      setLoading(false)
    }
    fetchArtisans()
  }, [])

  const filtered = artisans.filter(a => {
    const name = a.users?.name?.toLowerCase() || ''
    const matchSearch = !search || name.includes(search.toLowerCase())
    const matchMetier = metier === 'Tous' || normalizeMetier(a.metier) === requestedMetier
    return matchSearch && matchMetier
  }).sort((a, b) => Number(!!a.is_test) - Number(!!b.is_test))

  const demoCount = filtered.filter(a => a.is_test).length

  return (
    <div style={{ minHeight: '100vh', background: 'var(--ui-canvas)' }}>
      <Navbar />

      {/* Orange Hero */}
      <section className="afrione-gradient artisans-hero" style={{ position: 'relative', overflow: 'hidden', paddingTop: '64px', minHeight: '220px', display: 'flex', alignItems: 'center' }}>
        {/* Floating white squares */}
        <div style={{ position: 'absolute', top: '20%', left: '5%', width: 48, height: 48, border: '2px solid rgba(255,255,255,0.2)', borderRadius: 10, animation: 'floatSquare 5s ease-in-out infinite' }} />
        <div style={{ position: 'absolute', top: '55%', right: '7%', width: 32, height: 32, background: 'rgba(255,255,255,0.12)', borderRadius: 8, animation: 'floatSquare 4s ease-in-out infinite 1s' }} />
        <div style={{ position: 'absolute', top: '30%', right: '22%', width: 20, height: 20, background: 'rgba(255,255,255,0.16)', borderRadius: 5, animation: 'floatSquareSlow 6s ease-in-out infinite 2s' }} />
        <div style={{ position: 'absolute', bottom: '20%', left: '18%', width: 60, height: 60, border: '1.5px solid rgba(255,255,255,0.13)', borderRadius: 14, animation: 'floatSquareSlow 7s ease-in-out infinite 0.5s' }} />
        <div style={{ position: 'absolute', top: '45%', left: '38%', width: 14, height: 14, background: 'rgba(255,255,255,0.22)', borderRadius: 4, animation: 'floatSquareDrift 5s ease-in-out infinite 3s' }} />
        {/* Content */}
        <div className="page-container artisans-hero-content" style={{ position: 'relative', zIndex: 10, padding: '32px 32px' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', background: 'rgba(255,255,255,0.15)', backdropFilter: 'blur(10px)', border: '1px solid rgba(255,255,255,0.28)', borderRadius: '20px', padding: '5px 14px', marginBottom: '14px' }}>
            <span style={{ fontSize: '10px', fontWeight: 700, color: 'white', letterSpacing: '0.12em', fontFamily: 'var(--font-body)' }}>ANNUAIRE</span>
          </div>
          <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 'clamp(26px, 4vw, 40px)', fontWeight: 800, color: 'white', margin: '0 0 10px', textShadow: '0 2px 20px rgba(0,0,0,0.1)' }}>Trouvez votre artisan</h1>
          <p style={{ color: 'rgba(255,255,255,0.82)', fontSize: '15px', margin: 0 }}>
            {loading ? 'Chargement...' : loadError ? 'Annuaire indisponible' : `${filtered.length - demoCount} profils professionnels à Abidjan${demoCount ? ` · ${demoCount} profils de démonstration` : ''}`}
          </p>
        </div>
      </section>

      <div className="artisans-results" style={{ padding: isMobile ? '16px 0 48px' : '32px 16px 64px' }}>
        <div className="page-container">

          {/* Recherche */}
          <div className="artisans-search" style={{
            background: '#FFFFFF', border: '1.5px solid var(--ui-border)', borderRadius: '16px', padding: '16px', marginBottom: '24px',
            boxShadow: NEU_SMALL,
          }}>
            <div style={{ position: 'relative' }}>
              <Search size={18} style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', color: '#8B95A5' }} />
              <label htmlFor="artisan-search" className="sr-only">Rechercher un artisan par nom</label>
              <input id="artisan-search" className="afrione-field" type="search" value={search} onChange={e => setSearch(e.target.value)}
                placeholder="Rechercher par nom..."
                style={{
                  width: '100%', paddingLeft: '48px', padding: '10px 14px 10px 48px',
                  background: 'var(--ui-canvas)', border: '1.5px solid var(--ui-border)', borderRadius: '10px',
                  fontSize: '15px', color: 'var(--ui-ink)', outline: 'none',
                  fontFamily: "'Inter', sans-serif",
                }}
              />
            </div>
          </div>

          {/* Filtres métier */}
          {isMobile && (
            <div style={{ marginBottom: '20px' }}>
              <label htmlFor="artisan-metier" style={{ display: 'block', fontSize: '15px', fontWeight: 700, marginBottom: '8px', color: 'var(--ui-ink)' }}>Métier recherché</label>
              <select id="artisan-metier" className="afrione-field" value={metier} onChange={event => selectMetier(event.target.value)} style={{ width: '100%', minHeight: '48px', padding: '10px 14px', borderRadius: '12px', border: '1.5px solid var(--ui-border)', background: '#FFFFFF', color: 'var(--ui-ink)', fontSize: '16px' }}>
                {METIERS.map(option => <option key={option} value={option}>{option}</option>)}
              </select>
            </div>
          )}
          {!isMobile && <div style={{ display: 'flex', gap: '8px', overflowX: 'auto', paddingBottom: '8px', marginBottom: '32px' }}>
            {METIERS.map(m => (
              <button type="button" className="afrione-action" key={m} aria-pressed={metier === m} onClick={() => selectMetier(m)} style={{
                flexShrink: 0, padding: '8px 16px', borderRadius: '20px', fontSize: '14px', fontWeight: 500,
                cursor: 'pointer', transition: 'all 0.2s', border: 'none',
                background: metier === m ? '#E85D26' : '#FFFFFF',
                color: metier === m ? '#FFFFFF' : 'var(--ui-muted)',
                boxShadow: metier === m ? '0 4px 12px rgba(232,93,38,0.3)' : NEU_SMALL,
              }}>
                {(() => { const I = METIER_ICON_MAP[m]; return m !== 'Tous' && I ? <I size={13} style={{marginRight:2}} /> : null })()}{m}
              </button>
            ))}
          </div>}

          {loading ? (
            <div style={{ display: 'flex', justifyContent: 'center', padding: '80px 0' }}>
              <div style={{ width: '40px', height: '40px', border: '4px solid rgba(232,93,38,0.2)', borderTop: '4px solid #E85D26', borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
            </div>
          ) : loadError ? (
            <p role="alert" style={{ textAlign: 'center', padding: '80px 0' }}>
              Impossible de charger l’annuaire. Réessayez dans quelques instants.
            </p>
          ) : filtered.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '80px 0' }}>
              <p style={{ fontSize: '48px', marginBottom: '16px' }}><UiSearch className="ui-glyph" aria-hidden="true" /></p>
              <h3 className="font-display" style={{ fontSize: '20px', fontWeight: 700, color: 'var(--ui-ink)' }}>Aucun artisan trouvé</h3>
              <p style={{ color: 'var(--ui-muted)', marginTop: '8px' }}>{!search && metier !== 'Tous' ? 'Aucun profil vérifié dans cette catégorie pour le moment.' : 'Essayez avec d’autres critères.'}</p>
            </div>
          ) : (
            <div style={{ position: 'relative' }}>
              {/* Orange decorative squares */}
              <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'repeat(auto-fill,minmax(300px,1fr))', gap: '16px' }}>
              {filtered.map(a => {
                const coverPhoto = a.portfolio?.[0] || null
                const avatarUrl = a.users?.avatar_url || null
                const name = a.users?.name || a.metier || 'Artisan'
                const rating = a.rating_avg || 0
                const stars = Math.round(rating)

                return (
                  <Link key={a.id} href={`/artisans/${a.id}`} style={{ textDecoration: 'none' }}>
                    <div className="artisan-directory-card" style={{
                      background: '#FFFFFF', borderRadius: '20px', overflow: 'hidden',
                      border: '1.5px solid var(--ui-border)', cursor: 'pointer',
                      boxShadow: NEU_SHADOW,
                      transition: 'all 0.25s',
                    }}
                      onMouseEnter={e => {
                        (e.currentTarget as HTMLElement).style.transform = 'translateY(-6px)'
                        ;(e.currentTarget as HTMLElement).style.boxShadow = NEU_HOVER
                        ;(e.currentTarget as HTMLElement).style.borderColor = '#E85D26'
                      }}
                      onMouseLeave={e => {
                        (e.currentTarget as HTMLElement).style.transform = 'translateY(0)'
                        ;(e.currentTarget as HTMLElement).style.boxShadow = NEU_SHADOW
                        ;(e.currentTarget as HTMLElement).style.borderColor = 'var(--ui-border)'
                      }}>

                      {/* Cover photo */}
                      <div className="artisan-directory-cover" style={{ position: 'relative', height: '180px', background: coverPhoto ? 'var(--ui-border)' : 'var(--ui-canvas)', overflow: 'hidden' }}>
                        {coverPhoto ? (
                          <img src={coverPhoto} alt={a.metier} style={{ width: '100%', height: '100%', objectFit: 'cover', opacity: 0.9 }} />
                        ) : (
                          <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            {(() => { const I = METIER_ICON_MAP[a.metier] || Wrench; return <I size={56} color='rgba(232,93,38,0.25)' /> })()}
                          </div>
                        )}
                        {/* Badges */}
                        <div style={{ position: 'absolute', top: '12px', right: '12px', display: 'flex', flexDirection: 'column', gap: '6px', alignItems: 'flex-end' }}>
                          {!a.is_test && <span style={{ fontSize: '11px', color: '#2B6B3E', background: 'rgba(240,255,244,0.95)', border: '1px solid rgba(43,107,62,0.3)', padding: '3px 10px', borderRadius: '20px', fontWeight: 600 }}>✓ Vérifié</span>}
                          {!a.is_test && a.is_available && (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '11px', color: '#2B6B3E', background: 'rgba(240,255,244,0.95)', border: '1px solid rgba(43,107,62,0.3)', padding: '3px 10px', borderRadius: '20px', fontWeight: 600 }}>
                              <span style={{ width: '6px', height: '6px', background: '#2B6B3E', borderRadius: '50%', display: 'inline-block' }} /> Disponible
                            </span>
                          )}
                        </div>

                        {/* Avatar en bas */}
                        <div style={{ position: 'absolute', bottom: '-24px', left: '20px', width: '56px', height: '56px', borderRadius: '14px', border: '3px solid white', overflow: 'hidden', background: 'var(--ui-canvas)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: NEU_SMALL }}>
                          {avatarUrl
                            ? <img src={avatarUrl} alt={name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                            : <span style={{ fontSize: '22px', fontWeight: 700, color: 'var(--ui-muted)' }}>{name[0]?.toUpperCase()}</span>
                          }
                        </div>
                      </div>

                      {/* Contenu */}
                      <div className="artisan-directory-info" style={{ padding: '16px 20px 20px', paddingTop: '36px' }}>
                        <h3 className="font-display" style={{ fontSize: '17px', fontWeight: 800, color: 'var(--ui-ink)', marginBottom: '2px' }}>{name}</h3>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', color: 'var(--ui-muted)', marginBottom: '8px' }}>
                          <span className="afrione-gradient-text" style={{ fontWeight: 600 }}>{(() => { const I = METIER_ICON_MAP[a.metier]; return I ? <I size={13} style={{display:'inline',verticalAlign:'middle',marginRight:3}} /> : null })()}{a.metier}</span>
                          <span>·</span>
                          <MapPin size={11} />
                          <span>{a.users?.quartier || 'Abidjan'}</span>
                        </div>
                        {a.entreprises && (
                          <div style={{ marginBottom: '10px' }}>
                            <span
                              style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '11px', color: '#60a5fa', background: 'rgba(96,165,250,0.1)', border: '1px solid rgba(96,165,250,0.2)', padding: '3px 10px', borderRadius: '12px', textDecoration: 'none', fontWeight: 600 }}>
                              <Building2 size={10} /> {a.entreprises.name}
                            </span>
                          </div>
                        )}

                        {a.is_test && (
                          <div style={{ margin: '12px 0', fontSize: 14, color: 'var(--ui-muted)' }}>
                            <p>{a.bio}</p>
                            <p style={{ marginTop: 4 }}>Profil de test.</p>
                          </div>
                        )}

                        {/* Étoiles */}
                        {!a.is_test && <>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '16px' }}>
                          <div style={{ display: 'flex', gap: '2px' }}>
                            {Array.from({ length: 5 }).map((_, i) => (
                              <Star key={i} size={13} style={{ color: i < stars ? '#C9A84C' : 'var(--ui-border)' }} fill={i < stars ? '#C9A84C' : 'none'} />
                            ))}
                          </div>
                          <span style={{ fontWeight: 700, fontSize: '14px', color: 'var(--ui-ink)' }}>{rating > 0 ? rating.toFixed(1) : '—'}</span>
                          <span style={{ fontSize: '12px', color: 'var(--ui-muted)' }}>({a.rating_count || 0} avis)</span>
                        </div>

                        {/* Stats */}
                        <div className="artisan-directory-stats" style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: '8px', marginBottom: '16px' }}>
                          {[
                            { value: a.mission_count || 0, label: 'Missions' },
                            { value: `${a.years_experience || 0}ans`, label: 'Exp.' },
                            { value: `~${a.response_time_min || 30}min`, label: 'Réponse' },
                          ].map(s => (
                            <div key={s.label} style={{
                              background: 'var(--ui-canvas)', borderRadius: '10px', padding: '8px', textAlign: 'center',
                              border: '1px solid var(--ui-border)',
                            }}>
                              <div style={{ fontWeight: 700, fontSize: '13px', color: 'var(--ui-ink)' }}>{s.value}</div>
                              <div style={{ fontSize: '11px', color: 'var(--ui-muted)' }}>{s.label}</div>
                            </div>
                          ))}
                        </div>

                        </>}

                        {/* Portfolio preview (3 petites photos si dispo) */}
                        {a.portfolio?.length > 1 && (
                          <div className="artisan-directory-portfolio" style={{ display: 'flex', gap: '4px', marginBottom: '16px' }}>
                            {a.portfolio.slice(1, 4).map((url: string, i: number) => (
                              <div key={i} style={{ flex: 1, aspectRatio: '1', borderRadius: '8px', overflow: 'hidden', background: 'var(--ui-canvas)' }}>
                                <img src={url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                              </div>
                            ))}
                            {a.portfolio.length > 4 && (
                              <div style={{ flex: 1, aspectRatio: '1', borderRadius: '8px', overflow: 'hidden', background: 'var(--ui-canvas)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '12px', fontWeight: 700, color: 'var(--ui-muted)' }}>
                                +{a.portfolio.length - 4}
                              </div>
                            )}
                          </div>
                        )}

                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end' }}>
                          <span className="afrione-gradient-text" style={{ fontSize: '13px', fontWeight: 600 }}>Voir le profil →</span>
                        </div>
                      </div>
                    </div>
                  </Link>
                )
              })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
