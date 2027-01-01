'use client'
import { useState } from 'react'
import Navbar from '@/components/layout/Navbar'
import Link from 'next/link'
import { ChevronDown, MessageCircle, Phone, Mail, Zap } from 'lucide-react'

const FAQS = {
  client: [
    { q: 'Comment demander une intervention ?', a: 'Choisissez un artisan ou décrivez votre besoin. Vous pouvez ensuite discuter des travaux, consulter le devis et suivre la mission dans votre espace.' },
    { q: 'Comment fonctionne le paiement ?', a: 'Une fois le devis confirmé, vérifiez les moyens de paiement proposés dans la mission. Le statut de paiement vous indique si le règlement a été confirmé.' },
    { q: 'Que faire si je ne suis pas satisfait ?', a: 'Ouvrez la mission et utilisez l’action permettant de signaler un problème si elle est disponible. Consultez le statut du litige depuis votre espace.' },
    { q: 'Comment choisir un artisan ?', a: 'Comparez les métiers, zones d’intervention, disponibilités et avis affichés sur les profils avant de choisir.' },
    { q: 'Puis-je annuler une mission ?', a: 'Consultez les actions disponibles dans votre mission. Les modalités dépendent de son statut et du devis accepté.' },
  ],
  artisan: [
    { q: 'Comment m’inscrire comme artisan ?', a: 'Cliquez sur Devenir artisan, complétez votre profil et transmettez les documents requis pour vérifier votre dossier.' },
    { q: 'Comment connaître le montant que je recevrai ?', a: 'Consultez le détail du devis et les montants affichés dans votre espace professionnel avant de confirmer.' },
    { q: 'Quand est-ce que je reçois mon argent ?', a: 'Consultez l’état des paiements dans votre espace professionnel. Les délais et moyens de retrait dépendent du prestataire de paiement.' },
    { q: 'Comment améliorer mon profil ?', a: 'Ajoutez vos compétences, des exemples de travaux et des informations à jour sur vos disponibilités.' },
  ],
}

const NEU_SHADOW = 'var(--ui-shadow-card)'
const NEU_SMALL  = 'var(--ui-shadow-soft)'

function Accordion({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false)
  return (
    <button className="afrione-action"
      aria-expanded={open} onClick={() => setOpen(o => !o)}
      style={{
        width: '100%', textAlign: 'left',
        background: '#FFFFFF',
        border: '1.5px solid var(--ui-border)',
        borderRadius: '16px', overflow: 'hidden',
        transition: 'all 0.2s',
        boxShadow: NEU_SMALL,
        cursor: 'pointer', padding: 0,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '20px' }}>
        <span style={{ fontFamily: "'Satoshi', sans-serif", fontWeight: 700, color: 'var(--ui-ink)', fontSize: '14px', paddingRight: '16px' }}>{q}</span>
        <ChevronDown size={16} style={{ color: '#8B95A5', flexShrink: 0, transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
      </div>
      {open && (
        <div style={{ padding: '0 20px 20px', background: 'var(--ui-canvas)', fontSize: '14px', color: 'var(--ui-muted)', lineHeight: '1.7' }}>
          {a}
        </div>
      )}
    </button>
  )
}

export default function AidePage() {
  const [tab, setTab] = useState<'client' | 'artisan'>('client')

  return (
    <div style={{ minHeight: '100vh', background: 'var(--ui-canvas)' }}>
      <Navbar />
      <div style={{ paddingTop: '96px', paddingBottom: '64px', paddingLeft: '16px', paddingRight: '16px' }}>
        <div className="page-container" style={{ maxWidth: '768px' }}>

          {/* Header */}
          <div style={{ textAlign: 'center', marginBottom: '48px' }}>
            <span className="section-label" style={{ display: 'block', marginBottom: '8px' }}>CENTRE D'AIDE</span>
            <h1 style={{ fontFamily: "'Satoshi', sans-serif", fontSize: '36px', fontWeight: 700, color: 'var(--ui-ink)', marginBottom: '12px' }}>
              Comment pouvons-nous<br />vous aider ?
            </h1>
            <p style={{ color: 'var(--ui-muted)' }}>Trouvez des réponses à vos questions ci-dessous</p>
          </div>

          {/* Quick links */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '16px', marginBottom: '48px' }}>
            {[
              { icon: Zap, title: 'Faire un diagnostic', href: '/diagnostic', color: '#E85D26' },
              { icon: MessageCircle, title: 'Mes conversations', href: '/messages', color: '#E85D26' },
              { icon: Phone, title: 'Mes missions', href: '/dashboard', color: '#C9A84C' },
            ].map(item => (
              <Link key={item.title} href={item.href}
                style={{
                  display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: '12px',
                  padding: '24px 16px', background: '#FFFFFF', borderRadius: '16px',
                  border: '1.5px solid var(--ui-border)',
                  boxShadow: NEU_SHADOW,
                  textDecoration: 'none',
                  transition: 'transform 0.2s, box-shadow 0.2s',
                }}
                onMouseEnter={e => {
                  (e.currentTarget as HTMLElement).style.transform = 'translateY(-3px)'
                  ;(e.currentTarget as HTMLElement).style.boxShadow = 'var(--ui-shadow-card)'
                }}
                onMouseLeave={e => {
                  (e.currentTarget as HTMLElement).style.transform = 'translateY(0)'
                  ;(e.currentTarget as HTMLElement).style.boxShadow = NEU_SHADOW
                }}
              >
                <item.icon size={24} style={{ color: item.color }} />
                <span style={{ fontFamily: "'Satoshi', sans-serif", fontWeight: 700, color: 'var(--ui-ink)', fontSize: '14px' }}>{item.title}</span>
              </Link>
            ))}
          </div>

          {/* Tab */}
          <div style={{ display: 'flex', background: 'var(--ui-canvas)', border: '1.5px solid var(--ui-border)', borderRadius: '16px', padding: '4px', marginBottom: '32px', boxShadow: 'var(--ui-shadow-inset)' }}>
            {[
              { id: 'client' as const, label: 'Questions clients' },
              { id: 'artisan' as const, label: 'Questions artisans' },
            ].map(t => (
              <button className="afrione-action" key={t.id} onClick={() => setTab(t.id)}
                style={{
                  flex: 1, padding: '10px', fontSize: '14px', fontWeight: 600, borderRadius: '12px', border: 'none', cursor: 'pointer',
                  transition: 'all 0.2s',
                  background: tab === t.id ? '#FFFFFF' : 'transparent',
                  color: tab === t.id ? 'var(--ui-ink)' : 'var(--ui-muted)',
                  boxShadow: tab === t.id ? NEU_SMALL : 'none',
                }}>
                {t.label}
              </button>
            ))}
          </div>

          {/* FAQ */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {FAQS[tab].map(faq => <Accordion key={faq.q} q={faq.q} a={faq.a} />)}
          </div>

          {/* Contact CTA */}
          <div style={{
            marginTop: '48px', background: '#FFFFFF', borderRadius: '20px', padding: '32px', textAlign: 'center',
            boxShadow: NEU_SHADOW, border: '1.5px solid var(--ui-border)',
          }}>
            <h2 style={{ fontFamily: "'Satoshi', sans-serif", fontSize: '22px', fontWeight: 700, color: 'var(--ui-ink)', marginBottom: '8px' }}>
              Vous n'avez pas trouvé votre réponse ?
            </h2>
            <p style={{ color: 'var(--ui-muted)', fontSize: '14px', marginBottom: '18px' }}>Pour une intervention en cours, ouvrez la mission concernée. Les coordonnées du support restent à configurer.</p>
            <Link href="/dashboard" className="ux-primary">Retrouver ma mission</Link>
          </div>
        </div>
      </div>
    </div>
  )
}
