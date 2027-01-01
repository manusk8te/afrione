import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/lib/site'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/api/', '/admin', '/dashboard', '/artisan-space/dashboard', '/entreprise-space/dashboard', '/warroom/', '/payment/', '/matching', '/suivi/', '/dispatch/', '/design'],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  }
}
