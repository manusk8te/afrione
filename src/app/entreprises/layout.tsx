import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Entreprises du bâtiment à Abidjan',
  description: 'Trouvez une entreprise du bâtiment vérifiée à Abidjan pour vos chantiers.',
  alternates: { canonical: '/entreprises' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
