import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: "Centre d'aide",
  description: 'Réponses aux questions des clients et des artisans sur AfriOne.',
  alternates: { canonical: '/aide' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
