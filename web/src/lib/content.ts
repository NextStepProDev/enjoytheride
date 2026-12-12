import { getPayload } from 'payload'
import config from '@payload-config'

import type { Locale } from '@/i18n/config'
import type { SiteConfig } from '@/payload-types'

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
