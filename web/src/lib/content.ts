import { getPayload } from 'payload'
import config from '@payload-config'

import type { Locale } from '@/i18n/config'
import { startOfPolishDay } from '@/lib/polishDay'
import type { SiteConfig, Trip } from '@/payload-types'

/**
 * The ONLY entry point to content from the site side (Local API — same
 * process, no network hop).
 *
 * Rules carried over from abcwspinania:
 *  - the empty fallback is DELIBERATE: `next build` runs without a database
 *    (CI, the image), and a database outage gives an empty section, not a 500.
 *    Logged as `warn`, because the build-time case is expected;
 *  - every collection query gives `limit` explicitly (Payload's default is 10,
 *    and a cut list leaves no trace);
 *  - every query on a collection with drafts filters `_status: published` —
 *    the Local API skips access rules, so nothing else stops a draft;
 *  - every query passes `locale` (and `fallbackLocale: false`, matching the
 *    config), so /en never shows Polish text by accident.
 */
async function withPayloadSafe<T>(
  label: string,
  run: (payload: Awaited<ReturnType<typeof getPayload>>) => Promise<T>,
  fallback: T,
): Promise<T> {
  try {
    const payload = await getPayload({ config })
    return await run(payload)
  } catch (error) {
    console.warn(`Content unavailable (${label}), rendering empty:`, error)
    return fallback
  }
}

const EMPTY_SITE_CONFIG: SiteConfig = {
  id: 0,
  email: null,
  phone: null,
  instagram: null,
  facebook: null,
}

export function getSiteConfig(locale: Locale): Promise<SiteConfig> {
  return withPayloadSafe(
    'site-config',
    (payload) =>
      payload.findGlobal({ slug: 'site-config', locale, fallbackLocale: false, depth: 0 }),
    EMPTY_SITE_CONFIG,
  )
}

/**
 * Published trips that have not ended yet, soonest first. "Not ended" is
 * measured against the POLISH day (`lib/polishDay.ts`): a trip stays on the
 * list through its last day and drops off at Polish midnight after it.
 * 100 is far above any real offer; the limit is here because Payload's
 * default of 10 would cut the list without a trace.
 */
export function getUpcomingTrips(locale: Locale, now: Date = new Date()): Promise<Trip[]> {
  return withPayloadSafe(
    'trips',
    async (payload) =>
      (
        await payload.find({
          collection: 'trips',
          where: {
            and: [
              { _status: { equals: 'published' } },
              { endDate: { greater_than_equal: startOfPolishDay(now).toISOString() } },
            ],
          },
          sort: 'startDate',
          limit: 100,
          depth: 1,
          locale,
          fallbackLocale: false,
        })
      ).docs,
    [],
  )
}

/** One published trip by its slug, or null — past trips included (old links keep working). */
export function getTripBySlug(locale: Locale, slug: string): Promise<Trip | null> {
  return withPayloadSafe(
    'trip',
    async (payload) =>
      (
        await payload.find({
          collection: 'trips',
          where: {
            and: [{ _status: { equals: 'published' } }, { slug: { equals: slug } }],
          },
          limit: 1,
          depth: 1,
          locale,
          fallbackLocale: false,
        })
      ).docs[0] ?? null,
    null,
  )
}
