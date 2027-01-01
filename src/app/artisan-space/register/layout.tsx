import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Devenir artisan AfriOne',
  description: 'Inscrivez-vous comme artisan et recevez des missions près de chez vous à Abidjan.',
  alternates: { canonical: '/artisan-space/register' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
