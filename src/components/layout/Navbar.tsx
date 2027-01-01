'use client'
import { useState, useEffect } from 'react'
import Link from 'next/link'
import Brand from '@/components/brand/Brand'
import SpaceSwitch from '@/components/layout/SpaceSwitch'
import { usePathname, useRouter } from 'next/navigation'
import { Menu, X, LogOut, LayoutDashboard, Wrench, ShieldCheck, Building2, Bell, FileText } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { useIsMobile } from '@/hooks/useIsMobile'
import { supabase } from '@/lib/supabase'

const NEU_SM = 'var(--ui-shadow-soft)'
const NEU_MD = 'var(--ui-shadow-card)'

export default function Navbar() {
  const isMobile = useIsMobile()
  const { user, userRole, userName, hasArtisanProfile, artisanId, loading, signOut } = useAuth()
  const [scrolled,     setScrolled]     = useState(false)
  const [menuOpen,     setMenuOpen]     = useState(false)
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [urgentCount,  setUrgentCount]  = useState(0)
  const pathname = usePathname()
  const router   = useRouter()

  // Badge urgent — écoute les dispatch_attempts en temps réel pour cet artisan
  useEffect(() => {
    if (!artisanId) { setUrgentCount(0); return }

    const loadCount = async () => {
      const { count } = await supabase
        .from('dispatch_attempts')
        .select('id', { count: 'exact', head: true })
        .eq('artisan_id', artisanId)
        .is('response', null)
        .gt('expires_at', new Date().toISOString())
      setUrgentCount(count ?? 0)
    }

    loadCount()

    const channel = supabase
      .channel(`navbar-urgent:${artisanId}`)
      .on('postgres_changes', {
        event: '*', schema: 'public', table: 'dispatch_attempts',
        filter: `artisan_id=eq.${artisanId}`,
      }, () => loadCount())
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [artisanId])

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20)
    window.addEventListener('scroll', onScroll)
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => { setDropdownOpen(false); setMenuOpen(false) }, [pathname])

  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => { if (e.key === 'Escape') { setMenuOpen(false); setDropdownOpen(false) } }
    document.addEventListener('keydown', onEsc)
    return () => document.removeEventListener('keydown', onEsc)
  }, [])

  useEffect(() => {
    document.body.style.overflow = menuOpen ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [menuOpen])

  const isHome = pathname === '/'
  /* Hero is orange — white text when not scrolled on homepage */
  const onOrange = isHome && !scrolled

  // Zone sous la barre d'état (iPhone) : Safari la colore avec theme-color
  // ou, à défaut, avec le fond de la page (beige). On l'aligne sur la navbar :
  // orange sur le hero, blanc ailleurs.
  useEffect(() => {
    const color = onOrange ? '#C24A1F' : '#FFFFFF'
    let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    if (!meta) {
      meta = document.createElement('meta')
      meta.name = 'theme-color'
      document.head.appendChild(meta)
    }
    meta.content = color
    document.documentElement.style.backgroundColor = color
  }, [onOrange])

  const isArtisan        = hasArtisanProfile || userRole === 'artisan'
  const isEntrepriseAdmin = userRole === 'entreprise_admin'
  const artisanHref       = hasArtisanProfile ? '/artisan-space/dashboard' : '/artisan-space/register'

  const roleBadge = userRole === 'admin'
    ? { label: isArtisan ? 'Admin et artisan' : 'Admin', color: 'var(--wait)' }
    : isEntrepriseAdmin
    ? { label: 'Entreprise', color: 'var(--accent)' }
    : isArtisan
    ? { label: 'Artisan',    color: 'var(--accent)' }
    : { label: 'Client',     color: 'var(--ok)' }

  const links = [
    { href: '/artisans',  label: 'Artisans'},
    { href: '/diagnostic', label: 'Diagnostic'},
  ]

  /* shared pill button — white neumorphic on scrolled, glass on orange */
  const pillStyle = (active?: boolean): React.CSSProperties => scrolled
    ? { display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 16px', borderRadius: 'var(--r-control)', textDecoration: 'none', fontSize: '14px', fontWeight: 600, cursor: 'pointer', border: 'none', background: active ? '#fff1e8' : '#FFFFFF', boxShadow: NEU_SM, color: active ? '#cf450d' : 'var(--ui-ink)', transition: 'box-shadow 0.2s' }
    : { display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 16px', borderRadius: 'var(--r-control)', textDecoration: 'none', fontSize: '14px', fontWeight: 600, cursor: 'pointer', border: '1px solid rgba(255,255,255,0.3)', background: 'rgba(255,255,255,0.15)', backdropFilter: 'blur(10px)', color: 'white', transition: 'background 0.2s' }

  return (
    <nav className="site-navbar" data-hero={onOrange} style={{
      position: 'fixed', top: 0, left: 0, right: 0, zIndex: 999,
      transition: 'all 0.35s cubic-bezier(0.16,1,0.3,1)',
      background:    onOrange ? 'transparent' : '#FFFFFF',
      backdropFilter: scrolled ? 'blur(14px)' : 'none',
      borderBottom:  onOrange ? 'none' : '1px solid var(--ui-border)',
    }}>
      <div className="page-container">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: '64px' }}>

          {/* Logo */}
          <Link href="/" style={{ display: 'flex', alignItems: 'center', gap: '8px', textDecoration: 'none' }}>
            <Brand inverse={onOrange} />
          </Link>

          {/* Nav links */}
          {!isMobile && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              {links.map(l => (
                <Link key={l.href} href={l.href} style={{
                  fontSize: '14px', fontWeight: 500, padding: '8px 16px', borderRadius: 'var(--r-control)',
                  textDecoration: 'none', transition: 'color 0.2s',
                  color: pathname === l.href
                    ? '#cf450d'
                    : onOrange ? 'rgba(255,255,255,0.82)' : 'var(--ui-muted)',
                }}>
                  {l.label}
                </Link>
              ))}
            </div>
          )}

          {/* Right side */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {!isMobile && !isArtisan && !loading && (
              <Link className="afrione-action" href={user ? '/artisan-space/register' : '/auth?tab=signup&role=artisan&redirect=%2Fartisan-space%2Fregister'} style={pillStyle()}>
                <Wrench size={14} /> Devenir artisan
              </Link>
            )}
            {!isMobile && (
              loading ? (
                <div style={{ width: '80px', height: '36px', background: 'var(--ui-canvas)', borderRadius: 'var(--r-control)', opacity: 0.5 }} />
              ) : user ? (
                <>
                  {isEntrepriseAdmin && (
                    <Link className="afrione-action" href="/entreprise-space/dashboard" style={pillStyle()}>
                      <Building2 size={14} /> Espace Entreprise
                    </Link>
                  )}

                  {isArtisan && urgentCount > 0 && (
                    <button className="afrione-action"
                      onClick={() => router.push('/artisan-space/dashboard')}
                      style={{ position: 'relative', background: 'none', border: 'none', cursor: 'pointer', padding: '8px', display: 'flex', alignItems: 'center', color: onOrange ? 'white' : '#cf450d' }}
                      title="Mission urgente en attente"
                    >
                      <Bell size={20} style={{ animation: 'bellRing 0.6s ease-in-out infinite alternate' }} />
                      <span style={{
                        position: 'absolute', top: 2, right: 2,
                        background: 'var(--danger)', color: 'white',
                        borderRadius: '50%', width: 16, height: 16,
                        fontSize: 12, fontWeight: 700,
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        lineHeight: 1,
                      }}>
                        {urgentCount}
                      </span>
                    </button>
                  )}

                  {isArtisan && <SpaceSwitch artisanHref={artisanHref} onOrange={onOrange} />}

                  {userRole === 'admin' && (
                    <Link className="afrione-action" href="/admin" style={{ ...pillStyle(), color: 'var(--wait)' }}>
                      <ShieldCheck size={14} /> Admin
                    </Link>
                  )}

                  {/* Avatar + dropdown */}
                  <div style={{ position: 'relative' }}>
                    <button className="afrione-action" onClick={() => setDropdownOpen(!dropdownOpen)} style={{
                      display: 'flex', alignItems: 'center', gap: '8px',
                      background: scrolled ? '#FFFFFF' : 'rgba(255,255,255,0.15)',
                      backdropFilter: !scrolled ? 'blur(10px)' : 'none',
                      color: onOrange ? 'white' : 'var(--ui-ink)',
                      border: scrolled ? 'none' : '1px solid rgba(255,255,255,0.3)',
                      boxShadow: scrolled ? NEU_SM : 'none',
                      borderRadius: 'var(--r-control)', padding: '8px 14px',
                      cursor: 'pointer', fontSize: '14px', fontWeight: 600,
                      transition: 'all 0.2s',
                    }}>
                      <div style={{ width: '26px', height: '26px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '12px', fontWeight: 700, flexShrink: 0, background: scrolled ? '#fff1e8' : 'rgba(255,255,255,0.25)', color: scrolled ? '#cf450d' : 'white' }}>
                        {userName ? userName[0].toUpperCase() : '?'}
                      </div>
                      {userName}
                    </button>

                    {dropdownOpen && (
                      <div style={{ position: 'absolute', top: 'calc(100% + 8px)', right: 0, background: 'white', border: '1px solid var(--ui-border)', borderRadius: 'var(--r-card)', padding: '8px', minWidth: '220px', boxShadow: NEU_MD, zIndex: 1000 }}>
                        <div style={{ padding: '10px 12px', borderBottom: '1px solid var(--ui-border)', marginBottom: '8px' }}>
                          <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--ui-ink)' }}>{userName}</div>
                          <div style={{ fontSize: '12px', color: 'var(--ui-muted)', marginTop: '1px' }}>{user.email}</div>
                          <span style={{ display: 'inline-block', marginTop: '6px', fontSize: '12px', fontWeight: 600, color: 'white', background: roleBadge.color, padding: '2px 8px', borderRadius: 'var(--r-pill)' }}>
                            {roleBadge.label}
                          </span>
                        </div>
                        {[
                          { href: '/dashboard',                  label: 'Espace Client',    show: true,             color: 'var(--ui-ink)' },
                          { href: '/diagnostics',                label: 'Mes diagnostics',  show: true,             color: 'var(--ui-ink)' },
                          { href: '/entreprise-space/dashboard',  label: 'Espace Entreprise', show: isEntrepriseAdmin, color: 'var(--accent)' },
                          { href: '/admin',                       label: 'Panel Admin',      show: userRole==='admin', color: 'var(--wait)' },
                        ].filter(i => i.show).map(item => (
                          <Link key={item.href} href={item.href} onClick={() => setDropdownOpen(false)}
                            style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 12px', borderRadius: 'var(--r-control)', textDecoration: 'none', color: item.color, fontSize: '14px', transition: 'background 0.15s' }}
                            onMouseEnter={e => (e.currentTarget.style.background = 'var(--ui-canvas)')}
                            onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}>
                            {item.label === 'Espace Client'    && <LayoutDashboard size={14} />}
                            {item.label === 'Mes diagnostics'  && <FileText size={14} />}
                            {item.label === 'Espace Entreprise' && <Building2 size={14} />}
                            {item.label === 'Panel Admin'       && <ShieldCheck size={14} />}
                            {item.label}
                          </Link>
                        ))}
                        <button className="afrione-action" onClick={signOut}
                          style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 12px', borderRadius: 'var(--r-control)', color: 'var(--accent)', fontSize: '14px', background: 'none', border: 'none', cursor: 'pointer', width: '100%', textAlign: 'left', marginTop: '4px', borderTop: '1px solid var(--ui-canvas)', paddingTop: '12px', transition: 'background 0.15s' }}
                          onMouseEnter={e => (e.currentTarget.style.background = '#fff1e8')}
                          onMouseLeave={e => (e.currentTarget.style.background = 'none')}>
                          <LogOut size={14} /> Se déconnecter
                        </button>
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <Link className="afrione-action" href="/auth" style={pillStyle()}>
                    Connexion
                  </Link>
                  <Link href="/diagnostic" className="btn-primary" style={{ padding: '8px 16px', fontSize: '14px' }}>
                    Décrire mon problème
                  </Link>
                </>
              )
            )}

            {/* Hamburger */}
            {isMobile && (
              <button className="afrione-action site-navbar-toggle" aria-label={menuOpen ? "Fermer le menu" : "Ouvrir le menu"} aria-expanded={menuOpen} aria-controls="site-mobile-menu" onClick={() => setMenuOpen(!menuOpen)} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '8px', display: 'flex', color: onOrange ? 'white' : 'var(--ui-ink)', transition: 'color 0.3s' }}>
                {menuOpen ? <X size={20} /> : <Menu size={20} />}
              </button>
            )}
          </div>
        </div>

        {/* Mobile menu */}
        {menuOpen && (
          <div id="site-mobile-menu" className="site-mobile-menu">
            {links.map(l => (
              <Link key={l.href} href={l.href} onClick={() => setMenuOpen(false)}
                style={{ display: 'block', padding: '12px 16px', fontSize: '14px', fontWeight: 500, color: pathname === l.href ? '#cf450d' : 'var(--ui-ink)', textDecoration: 'none', borderRadius: 'var(--r-control)', transition: 'background 0.15s' }}
                onMouseEnter={e => (e.currentTarget.style.background = 'var(--ui-canvas)')}
                onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}>
                {l.label}
              </Link>
            ))}
            <div style={{ padding: '8px 16px', marginTop: '8px', borderTop: '1px solid var(--ui-border)', paddingTop: '16px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {!isArtisan && (
                <Link className="afrione-action" href={user ? '/artisan-space/register' : '/auth?tab=signup&role=artisan&redirect=%2Fartisan-space%2Fregister'} onClick={() => setMenuOpen(false)}
                  style={{ display: 'block', padding: '12px', textAlign: 'center', background: 'var(--accent-tint)', color: 'var(--accent-ink)', borderRadius: 'var(--r-control)', textDecoration: 'none', fontSize: '14px', fontWeight: 700, border: '1.5px solid rgba(207,69,13,0.3)' }}>
                  Devenir artisan
                </Link>
              )}
              {user ? (
                <>
                  {isEntrepriseAdmin && (
                    <Link className="afrione-action" href="/entreprise-space/dashboard" onClick={() => setMenuOpen(false)}
                      style={{ display: 'block', padding: '12px', textAlign: 'center', background: 'var(--accent-tint)', color: 'var(--accent)', borderRadius: 'var(--r-control)', textDecoration: 'none', fontSize: '14px', fontWeight: 700, boxShadow: NEU_SM }}>
                      Espace Entreprise
                    </Link>
                  )}
                  {isArtisan && <SpaceSwitch artisanHref={artisanHref} block onNavigate={() => setMenuOpen(false)} />}
                  {!isArtisan && <Link className="afrione-action" href="/dashboard" onClick={() => setMenuOpen(false)}
                    style={{ display: 'block', padding: '12px', textAlign: 'center', background: '#FFFFFF', color: 'var(--ui-ink)', borderRadius: 'var(--r-control)', textDecoration: 'none', fontSize: '14px', fontWeight: 600, boxShadow: NEU_SM }}>
                    Espace Client
                  </Link>}
                  <Link className="afrione-action" href="/diagnostics" onClick={() => setMenuOpen(false)}
                    style={{ display: 'block', padding: '12px', textAlign: 'center', background: '#FFFFFF', color: 'var(--ui-ink)', borderRadius: 'var(--r-control)', textDecoration: 'none', fontSize: '14px', fontWeight: 600, border: '2px solid var(--ui-border)' }}>
                    Mes diagnostics
                  </Link>
                  {userRole === 'admin' && (
                    <Link className="afrione-action" href="/admin" onClick={() => setMenuOpen(false)}
                      style={{ display: 'block', padding: '12px', textAlign: 'center', background: '#FFFFFF', color: 'var(--wait)', borderRadius: 'var(--r-control)', textDecoration: 'none', fontSize: '14px', fontWeight: 600, boxShadow: NEU_SM }}>
                      Panel Admin
                    </Link>
                  )}
                  <button className="afrione-action" onClick={signOut}
                    style={{ display: 'block', padding: '12px', textAlign: 'center', background: 'none', border: '2px solid var(--ui-border)', color: 'var(--accent)', borderRadius: 'var(--r-control)', fontSize: '14px', fontWeight: 600, cursor: 'pointer', width: '100%' }}>
                    Se déconnecter
                  </button>
                </>
              ) : (
                <>
                  <Link className="afrione-action" href="/auth"
                    style={{ display: 'block', textAlign: 'center', background: '#FFFFFF', color: 'var(--ui-ink)', fontWeight: 600, padding: '12px', borderRadius: 'var(--r-control)', textDecoration: 'none', fontSize: '14px', boxShadow: NEU_SM }}>
                    Connexion
                  </Link>
                  <Link href="/diagnostic" className="btn-primary" style={{ display: 'block', textAlign: 'center', padding: '12px', fontSize: '14px' }}>
                    Décrire mon problème
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </nav>
  )
}
