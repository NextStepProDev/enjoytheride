import type { MetadataRoute } from 'next'

import { LOCALES, localePath, type Locale } from '@/i18n/config'
import { getPublishedTripSlugs } from '@/lib/content'
import { SERVICE_EMAILS, TRANSLATED_PAGES, tripPaths, type LocalizedPaths } from '@/lib/seo'
import { SITE_URL } from '@/lib/site'

/** Re-read with the content, like the pages (see the layout's `revalidate`). */
export const revalidate = 300

/**
 * Every page in both languages, each with its hreflang pair — the list the
 * language switch uses, minus the email page (noindex, nobody searches for it).
 */
const PAGES = TRANSLATED_PAGES.filter((paths) => paths !== SERVICE_EMAILS)

/** One entry per language the page exists in, each listing its pairs. */
function entries(
  paths: LocalizedPaths,
  available: readonly Locale[] = LOCALES,
  lastModified?: string,
): MetadataRoute.Sitemap {
  const languages = Object.fromEntries(
    available.map((l) => [l, `${SITE_URL}${localePath(l, paths[l])}`]),
  )
  return available.map((locale) => ({
    url: `${SITE_URL}${localePath(locale, paths[locale])}`,
    ...(lastModified ? { lastModified } : {}),
    alternates: { languages },
  }))
}

/**
 * Trips: published ones, past included (their pages stay), each only in the
 * languages it is translated into. Without a database (the image build) the
 * list is empty — the build-time copy is dropped from the image like the
 * pages' (`scripts/drop-build-time-pages.mjs`).
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const perLanguage = await Promise.all(LOCALES.map((locale) => getPublishedTripSlugs(locale)))
  const trips = new Map<string, { languages: Locale[]; updatedAt: string }>()
  LOCALES.forEach((locale, index) => {
    for (const { slug, updatedAt } of perLanguage[index]!) {
      const entry = trips.get(slug) ?? { languages: [], updatedAt }
      entry.languages.push(locale)
      trips.set(slug, entry)
    }
  })

  return [
    ...PAGES.flatMap((paths) => entries(paths)),
    ...[...trips].flatMap(([slug, { languages, updatedAt }]) =>
      entries(tripPaths(slug), languages, updatedAt),
    ),
  ]
}
