import type { Metadata, Viewport } from 'next'
import './globals.css'
import '@/styles/frost-site.css'
import '@/styles/pages.css'
import '@/styles/ux-2027.css'
import { Suspense } from 'react'
import MobileDock from '@/components/layout/MobileDock'
import { Toaster } from 'react-hot-toast'
import { AuthProvider } from '@/contexts/AuthContext'
import DevPanel from '@/components/dev/DevPanel'

export const metadata: Metadata = {
  title: 'AfriOne — Trouver le bon artisan, au bon prix',
  icons: { icon: '/afrione-logo-official.png', apple: '/afrione-logo-official.png' },
  description: 'Plateforme de mise en relation entre artisans qualifiés et clients à Abidjan.',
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
        <link href="https://cdn.jsdelivr.net/npm/tailwindcss@2.2.19/dist/tailwind.min.css" rel="stylesheet" />
      </head>
      <body>
        <AuthProvider>
          {children}
          <Suspense fallback={null}><MobileDock /></Suspense>
          <Toaster position="top-right" containerClassName="site-notifications" />
          <DevPanel />
        </AuthProvider>
      </body>
    </html>
  )
}
