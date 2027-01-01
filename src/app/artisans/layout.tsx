import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Artisans vérifiés à Abidjan',
  description: 'Plombiers, électriciens, maçons, peintres : comparez les artisans vérifiés près de chez vous à Abidjan.',
  alternates: { canonical: '/artisans' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
