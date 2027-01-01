import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/lib/site'

const PAGES: { path: string; priority: number }[] = [
  { path: '', priority: 1 },
  { path: '/diagnostic', priority: 0.9 },
  { path: '/artisans', priority: 0.9 },
  { path: '/entreprises', priority: 0.7 },
  { path: '/artisan-space/register', priority: 0.7 },
  { path: '/entreprise-space/register', priority: 0.5 },
  { path: '/aide', priority: 0.4 },
]

export default function sitemap(): MetadataRoute.Sitemap {
  return PAGES.map(({ path, priority }) => ({ url: `${SITE_URL}${path}`, changeFrequency: 'weekly', priority }))
}
