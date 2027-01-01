import Link from 'next/link'
import SimpleHeader from '@/components/layout/SimpleHeader'

export default function NotFound() {
  return (
    <div style={{ minHeight: '100dvh', background: 'var(--ui-canvas)' }}>
      <SimpleHeader />
      <main style={{ maxWidth: '480px', margin: '0 auto', padding: '96px 20px', textAlign: 'center' }}>
        <h1 style={{ fontSize: 'clamp(28px, 6vw, 40px)', marginBottom: '12px' }}>Page introuvable</h1>
        <p style={{ color: 'var(--ui-muted)', marginBottom: '28px' }}>L’adresse a changé ou contient une erreur.</p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', justifyContent: 'center' }}>
          <Link href="/" className="btn-primary">Aller à l’accueil</Link>
          <Link href="/artisans" className="btn-outline">Voir les artisans</Link>
        </div>
      </main>
    </div>
  )
}
