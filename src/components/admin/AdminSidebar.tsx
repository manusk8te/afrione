'use client'
import { BarChart3 as UiBarChart3, Bot as UiBot, Building2 as UiBuilding2, Circle as UiCircle, Clapperboard as UiClapperboard, ClipboardList as UiClipboardList, CreditCard as UiCreditCard, FileText as UiFileText, FlaskConical as UiFlaskConical, Scale as UiScale, Store as UiStore, Users as UiUsers, UsersRound as UiUsersRound, Wallet as UiWallet, Wrench as UiWrench } from 'lucide-react'
import Brand from '@/components/brand/Brand'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Zap } from 'lucide-react'

export const ADMIN_NAV = [
  { id: 'overview',     label: "Vue d'ensemble", short: 'Vue',          icon: <UiBarChart3 className="ui-glyph" aria-hidden="true" /> },
  { id: 'litiges',      label: 'Litiges',         short: 'Litiges',      icon: <UiScale className="ui-glyph" aria-hidden="true" /> },
  { id: 'kyc',          label: 'Validations KYC', short: 'KYC',          icon: <UiCircle className="ui-glyph" aria-hidden="true" /> },
  { id: 'missions',     label: 'Missions',         short: 'Missions',     icon: <UiClipboardList className="ui-glyph" aria-hidden="true" /> },
  { id: 'artisans',     label: 'Artisans',         short: 'Artisans',     icon: <UiWrench className="ui-glyph" aria-hidden="true" /> },
  { id: 'questionnaire', label: 'Questionnaires',  short: 'Q&A',          icon: <UiFileText className="ui-glyph" aria-hidden="true" /> },
  { id: 'entreprises',  label: 'Entreprises',      short: 'Entrep.',      icon: <UiBuilding2 className="ui-glyph" aria-hidden="true" /> },
  { id: 'transactions', label: 'Transactions',     short: 'Transactions', icon: <UiCreditCard className="ui-glyph" aria-hidden="true" /> },
  { id: 'utilisateurs', label: 'Utilisateurs',     short: 'Users',        icon: <UiUsers className="ui-glyph" aria-hidden="true" /> },
  { id: 'prix',         label: 'Prix matériaux',   short: 'Prix',         icon: <UiWallet className="ui-glyph" aria-hidden="true" />, href: '/admin/prix' },
  { id: 'sources',      label: 'Sources de prix',  short: 'Sources',      icon: <UiStore className="ui-glyph" aria-hidden="true" />, href: '/admin/sources' },
  { id: 'cas-c',        label: 'Cas Complexes',     short: 'CasC',         icon: <UiClapperboard className="ui-glyph" aria-hidden="true" />, href: '/admin/cas-c-review' },
  { id: 'shadow-test',  label: 'Shadow Test IA',    short: 'Shadow',       icon: <UiFlaskConical className="ui-glyph" aria-hidden="true" />, href: '/admin/shadow-test' },
  { id: 'agent',        label: 'Agent IA — Runs',   short: 'Agent',        icon: <UiBot className="ui-glyph" aria-hidden="true" />, href: '/admin/agent' },
  { id: 'comptes',      label: 'Comptes & Test',    short: 'Comptes',      icon: <UiUsersRound className="ui-glyph" aria-hidden="true" />, href: '/admin/comptes' },
]

interface Props {
  activeId: string
  onTabChange?: (id: string) => void
  litigeCount?: number
  litigeNotif?: boolean
  adminName?: string
  questionnaireCount?: number
  casCCount?: number
}

export default function AdminSidebar({
  activeId,
  onTabChange,
  litigeCount = 0,
  litigeNotif = false,
  adminName = 'Admin',
  questionnaireCount = 0,
  casCCount = 0,
}: Props) {
  const pathname = usePathname()
  const isSubPage = ['/admin/prix', '/admin/sources', '/admin/shadow-test', '/admin/comptes', '/admin/agent'].includes(pathname)

  const getHref = (item: typeof ADMIN_NAV[0]) => {
    if (item.href) return item.href
    if (isSubPage) return '/admin'
    return undefined
  }

  const renderItem = (item: typeof ADMIN_NAV[0], compact = false) => {
    const isActive = item.id === activeId
    const href = getHref(item)

    const badge = item.id === 'litiges' && litigeCount > 0 ? (
      <span style={{
        marginLeft: 'auto', minWidth: '18px', height: '18px', borderRadius: 'var(--r-control)',
        background: litigeNotif ? '#b42318' : 'rgba(180,35,24,0.4)',
        color: 'white', fontSize: '12px', fontWeight: 700,
        display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 4px',
        flexShrink: 0,
      }}>
        {litigeCount}
      </span>
    ) : item.id === 'questionnaire' && questionnaireCount > 0 ? (
      <span style={{
        marginLeft: 'auto', minWidth: '18px', height: '18px', borderRadius: 'var(--r-control)',
        background: 'var(--accent)',
        color: 'white', fontSize: '12px', fontWeight: 700,
        display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 4px',
        flexShrink: 0,
      }}>
        {questionnaireCount}
      </span>
    ) : item.id === 'cas-c' && casCCount > 0 ? (
      <span style={{
        marginLeft: 'auto', minWidth: '18px', height: '18px', borderRadius: 'var(--r-control)',
        background: '#C9A84C',
        color: 'white', fontSize: '12px', fontWeight: 700,
        display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 4px',
        flexShrink: 0,
      }}>
        {casCCount}
      </span>
    ) : null

    const sharedStyle: React.CSSProperties = {
      display: 'flex',
      alignItems: 'center',
      justifyContent: compact ? 'center' : 'flex-start',
      gap: compact ? '0' : '10px',
      flexDirection: compact ? 'column' : 'row',
      padding: compact ? '8px 10px' : '10px 14px',
      borderRadius: 'var(--r-control)',
      fontSize: compact ? '12px' : '14px',
      fontWeight: isActive ? 600 : 400,
      color: isActive ? '#ffb08a' : '#cfc7c0',
      background: isActive ? 'rgba(232,93,38,0.2)' : 'transparent',
      border: 'none',
      cursor: 'pointer',
      textDecoration: 'none',
      transition: 'all 0.15s',
      whiteSpace: 'nowrap',
      textAlign: compact ? 'center' : 'left',
      width: compact ? 'auto' : '100%',
      flexShrink: 0,
      position: 'relative',
    }

    const content = (
      <>
        <span style={{ fontSize: compact ? '18px' : '15px', lineHeight: 1 }}>{item.icon}</span>
        <span>{compact ? item.short : item.label}</span>
        {!compact && badge}
        {compact && litigeCount > 0 && item.id === 'litiges' && (
          <span style={{
            position: 'absolute', top: '4px', right: '4px',
            width: '8px', height: '8px', borderRadius: '50%',
            background: litigeNotif ? '#b42318' : 'rgba(180,35,24,0.6)',
          }} />
        )}
        {compact && questionnaireCount > 0 && item.id === 'questionnaire' && (
          <span style={{
            position: 'absolute', top: '4px', right: '4px',
            width: '8px', height: '8px', borderRadius: '50%',
            background: 'var(--accent)',
          }} />
        )}
        {compact && casCCount > 0 && item.id === 'cas-c' && (
          <span style={{
            position: 'absolute', top: '4px', right: '4px',
            width: '8px', height: '8px', borderRadius: '50%',
            background: '#C9A84C',
          }} />
        )}
      </>
    )

    if (href) {
      return <Link key={item.id} href={href} style={sharedStyle}>{content}</Link>
    }

    return (
      <button className="afrione-action" key={item.id} onClick={() => onTabChange?.(item.id)} style={sharedStyle}>
        {content}
      </button>
    )
  }

  return (
    <>
      {/* ── DESKTOP SIDEBAR ─────────────────────────────────────── */}
      <aside style={{
        flexDirection: 'column',
        width: '220px',
        flexShrink: 0,
        background: 'var(--ui-ink)',
        borderRight: '1px solid rgba(255,255,255,0.07)',
        minHeight: '100vh',
        padding: '24px 12px',
        position: 'sticky',
        top: 0,
        height: '100vh',
        overflowY: 'auto',
      }} className="hidden lg:flex">
        {/* Logo */}
        <Link href="/" style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '36px', textDecoration: 'none', padding: '0 4px' }}>
          <Brand inverse />
        </Link>

        {/* Nav */}
        <nav style={{ display: 'flex', flexDirection: 'column', gap: '2px', flex: 1 }}>
          {ADMIN_NAV.map(item => renderItem(item, false))}
        </nav>

        {/* Admin info */}
        <div style={{ paddingTop: '16px', borderTop: '1px solid rgba(255,255,255,0.07)', display: 'flex', alignItems: 'center', gap: '10px', marginTop: '8px' }}>
          <div style={{ width: '30px', height: '30px', background: 'var(--accent)', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '13px', color: 'white', flexShrink: 0 }}>
            {adminName[0]?.toUpperCase()}
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--ui-canvas)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{adminName}</div>
            <div style={{ fontSize: '12px', color: '#cfc7c0' }}>Administrateur</div>
          </div>
        </div>
      </aside>

      {/* ── MOBILE TOP BAR ──────────────────────────────────────── */}
      <header style={{
        alignItems: 'center',
        gap: '4px',
        padding: '8px 12px',
        background: 'var(--ui-ink)',
        borderBottom: '1px solid rgba(255,255,255,0.07)',
        position: 'sticky',
        top: 0,
        zIndex: 50,
        overflowX: 'auto',
        flexShrink: 0,
      }} className="flex lg:hidden">
        <Link href="/" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '40px', height: '36px', background: 'transparent', borderRadius: 'var(--r-control)', marginRight: '8px', flexShrink: 0 }}>
          <img src="/afrione-logo-official.png" alt="AfriOne" width={30} height={24} style={{objectFit:"contain"}} />
        </Link>
        {ADMIN_NAV.map(item => renderItem(item, true))}
      </header>
    </>
  )
}
