import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Décrire mon problème',
  description: 'Décrivez votre panne ou vos travaux et recevez une estimation avant de choisir un artisan à Abidjan.',
  alternates: { canonical: '/diagnostic' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
