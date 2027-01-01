import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import '@/styles/liquid-glass.css'

export const metadata: Metadata = {
  title: 'Design system',
  robots: { index: false, follow: false },
}

export default function DesignLayout({ children }: { children: React.ReactNode }) {
  // Pages internes : visibles en prévisualisation, jamais sur le site public.
  if (process.env.VERCEL_ENV === 'production') notFound()
  return children
}
