import type { MetadataRoute } from 'next'

import { SITE_URL } from '@/lib/site'

/**
 * ⚠️ MUST live at the root of `app/`: inside a route group Next produces NO
 * route for it, without an error (abcwspinania, measured 19.09.2026).
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/admin', '/api/'] },
    sitemap: `${SITE_URL}/sitemap.xml`,
  }
}
