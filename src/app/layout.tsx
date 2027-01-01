import type { Metadata, Viewport } from 'next'
import './globals.css'
import '@/styles/frost-site.css'
import '@/styles/pages.css'
import '@/styles/system.css'
import { Toaster } from 'react-hot-toast'
import { AuthProvider } from '@/contexts/AuthContext'
import { SITE_URL } from '@/lib/site'
import dynamic from 'next/dynamic'

// Outil interne : absent du code envoyé aux visiteurs en production.
const DevPanel = process.env.NODE_ENV === 'production' ? () => null : dynamic(() => import('@/components/dev/DevPanel'))

const TITLE = 'AfriOne — Trouver le bon artisan, au bon prix'
const DESCRIPTION = 'Plombier, électricien, maçon, peintre : trouvez un artisan vérifié à Abidjan, avec un prix transparent et un paiement sécurisé.'

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: TITLE, template: '%s — AfriOne' },
  description: DESCRIPTION,
  icons: { icon: '/afrione-logo-official.png', apple: '/afrione-logo-official.png' },
  openGraph: {
    type: 'website',
    locale: 'fr_CI',
    siteName: 'AfriOne',
    title: TITLE,
    description: DESCRIPTION,
    images: [{ url: '/afrione-partage.jpg', width: 1200, height: 630, alt: 'AfriOne, artisans vérifiés à Abidjan' }],
  },
  twitter: { card: 'summary_large_image', title: TITLE, description: DESCRIPTION, images: ['/afrione-partage.jpg'] },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#FFFFFF',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <head>
        <link rel="preconnect" href="https://api.fontshare.com" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://api.fontshare.com/v2/css?f[]=satoshi@400,500,600,700,800,900&display=swap" rel="stylesheet" />
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet" />
      </head>
      <body>
        <AuthProvider>
          {children}
          <Toaster position="top-right" containerClassName="site-notifications" />
          <DevPanel />
        </AuthProvider>
      </body>
    </html>
  )
}
