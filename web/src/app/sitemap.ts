import type { MetadataRoute } from 'next'

import { LOCALES, localePath } from '@/i18n/config'
import { SERVICE_EMAILS, TRANSLATED_PAGES } from '@/lib/seo'
import { SITE_URL } from '@/lib/site'

/** Re-read with the content, like the pages (see the layout's `revalidate`). */
export const revalidate = 300

/**
 * Every page in both languages, each with its hreflang pair — the list the
 * language switch uses, minus the email page (noindex, nobody searches for it).
 */
const PAGES = TRANSLATED_PAGES.filter((paths) => paths !== SERVICE_EMAILS)

export default function sitemap(): MetadataRoute.Sitemap {
  return PAGES.flatMap((paths) =>
    LOCALES.map((locale) => ({
      url: `${SITE_URL}${localePath(locale, paths[locale])}`,
      alternates: {
        languages: Object.fromEntries(
          LOCALES.map((l) => [l, `${SITE_URL}${localePath(l, paths[l])}`]),
        ),
      },
    })),
  )
}
