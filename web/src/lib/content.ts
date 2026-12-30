import { getPayload, type DataFromGlobalSlug } from 'payload'
import config from '@payload-config'
import { cache } from 'react'

import type { Locale } from '@/i18n/config'
import { takenPlaces, waitingPeople } from '@/lib/bookingService'
import { tripBookingStatus } from '@/lib/bookings'
import { DEFAULT_DEPOSIT_PERCENT } from '@/lib/deposit'
import { difficultySteps, type DifficultyStep } from '@/lib/difficulty'
import { partnersOf, type Partner } from '@/lib/partners'
import { startOfPolishDay } from '@/lib/polishDay'
import { hasRichText } from '@/lib/pageContent'
import type { GalleryPhoto, SiteConfig, Trip } from '@/payload-types'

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
  depositPercent: DEFAULT_DEPOSIT_PERCENT,
}

export function getSiteConfig(locale: Locale): Promise<SiteConfig> {
  return withPayloadSafe(
    'site-config',
    (payload) =>
      payload.findGlobal({ slug: 'site-config', locale, fallbackLocale: false, depth: 0 }),
    EMPTY_SITE_CONFIG,
  )
}

/** What the five steps of difficulty are called in `locale`; nameless without a database. */
export function getDifficultySteps(locale: Locale): Promise<DifficultyStep[]> {
  return withPayloadSafe(
    'difficulty-scale',
    async (payload) =>
      difficultySteps(
        await payload.findGlobal({
          slug: 'difficulty-scale',
          locale,
          fallbackLocale: false,
          depth: 0,
        }),
      ),
    difficultySteps(null),
  )
}

/** The partners' logos; the same in both languages. */
export function getPartners(): Promise<Partner[]> {
  return withPayloadSafe(
    'partner-list',
    async (payload) => partnersOf(await payload.findGlobal({ slug: 'partner-list', depth: 1 })),
    [],
  )
}

/**
 * The label each trip shows, with its places COUNTED: no place left, or
 * somebody waiting for one, is "Brak miejsc" whatever the panel says
 * (`tripBookingStatus`). Two counts per trip — the offer is a handful of
 * trips. The bookings themselves never reach a page: only the label.
 */
async function withCountedPlaces(
  payload: Awaited<ReturnType<typeof getPayload>>,
  trips: Trip[],
): Promise<Trip[]> {
  const counts = await Promise.all(
    trips.map((trip) =>
      Promise.all([takenPlaces(payload, trip.id), waitingPeople(payload, trip.id)]),
    ),
  )
  return trips.map((trip, index) => ({
    ...trip,
    bookingStatus: tripBookingStatus(trip.bookingStatus, trip.places, ...counts[index]!),
  }))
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
      withCountedPlaces(
        payload,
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
            // The panel's "Zapisani" join (`Trips.ts`) would put every
            // participant into the page's data — never on the site.
            joins: false,
            locale,
            fallbackLocale: false,
          })
        ).docs,
      ),
    [],
  )
}

/**
 * Published trips that have ended, the latest first — "Za nami" under the list.
 * A trip moves here at the same Polish midnight at which it leaves
 * `getUpcomingTrips`. No counted places: nothing here can be booked.
 */
export function getPastTrips(locale: Locale, now: Date = new Date()): Promise<Trip[]> {
  return withPayloadSafe(
    'past trips',
    async (payload) =>
      (
        await payload.find({
          collection: 'trips',
          where: {
            and: [
              { _status: { equals: 'published' } },
              { endDate: { less_than: startOfPolishDay(now).toISOString() } },
            ],
          },
          sort: '-startDate',
          limit: 0, // All of them: they only grow, and none may drop off the end.
          depth: 1,
          joins: false, // Never the participants — see `getUpcomingTrips`.
          locale,
          fallbackLocale: false,
        })
      ).docs,
    [],
  )
}

/**
 * One published trip by its slug, or null — past trips included (old links
 * keep working). `cache`: the trip page reads it for metadata and for itself,
 * and once more in the other language for its `hreflang` pair.
 *
 * `draft: true` is the panel's PREVIEW only — the latest version, saved or
 * published, and no `_status` filter. The caller decides it from
 * `isPreviewRequest()` (`lib/preview.ts`), never from anything the visitor sends.
 */
export const getTripBySlug = cache(
  (locale: Locale, slug: string, draft = false): Promise<Trip | null> =>
    withPayloadSafe(
      'trip',
      async (payload) => {
        const trip = (
          await payload.find({
            collection: 'trips',
            where: draft
              ? { slug: { equals: slug } }
              : { and: [{ _status: { equals: 'published' } }, { slug: { equals: slug } }] },
            draft,
            limit: 1,
            depth: 1,
            joins: false,
            locale,
            fallbackLocale: false,
          })
        ).docs[0]
        return trip ? ((await withCountedPlaces(payload, [trip]))[0] ?? null) : null
      },
      null,
    ),
)

/**
 * Every published trip with a title in `locale` — past ones too, their pages
 * still exist — for the sitemap. A trip with no title in this language is not
 * translated yet and has no page in it.
 * 500: far above any real offer; the limit is here because Payload's default
 * of 10 would cut the sitemap silently.
 */
export function getPublishedTripSlugs(
  locale: Locale,
): Promise<{ slug: string; updatedAt: string }[]> {
  return withPayloadSafe(
    'trip-slugs',
    async (payload) =>
      (
        await payload.find({
          collection: 'trips',
          where: {
            and: [{ _status: { equals: 'published' } }, { title: { exists: true } }],
          },
          select: { slug: true, title: true, updatedAt: true },
          joins: false,
          limit: 500,
          depth: 0,
          locale,
          fallbackLocale: false,
        })
      ).docs
        .filter((trip) => trip.title?.trim())
        .map(({ slug, updatedAt }) => ({ slug, updatedAt })),
    [],
  )
}

/** The globals that hold a page's content (`globals/`), each read by its page. */
export type PageSlug =
  | 'home-page'
  | 'why-us-page'
  | 'faq-page'
  | 'about-page'
  | 'contact-page'
  | 'terms-of-participation'
  | 'financial-guarantee'
  | 'standard-information-form'
  | 'privacy-policy'
  | 'terms-of-service'

// `cache`: a page reads its global twice per request — for `generateMetadata`
// and for the page itself. React dedupes the two within one render.
const findPage = cache(
  (slug: PageSlug, locale: Locale, draft: boolean): Promise<DataFromGlobalSlug<PageSlug> | null> =>
    withPayloadSafe(
      slug,
      async (payload) => {
        // depth 1: photos (`Media`) come as documents, not ids.
        const page = await payload.findGlobal({
          slug,
          locale,
          fallbackLocale: false,
          depth: 1,
          draft,
        })
        // "Unpublish" in the panel marks the global's own row `draft` and
        // keeps the text in it: off the site, as a draft trip is (rule 23).
        // Only globals with drafts have `_status`; the preview shows it anyway.
        return !draft && '_status' in page && page._status === 'draft' ? null : page
      },
      null,
    ),
)

/**
 * A content page's global in one language, or null without a database or
 * when the page was unpublished in the panel. A global never saved still comes
 * back (with empty fields) — the page renders its empty state either way.
 *
 * Without `draft` this is the global's own row — the PUBLISHED text (a draft
 * save writes only a version). `draft: true` is the panel's preview only,
 * decided by `pageRoute` from `isPreviewRequest()`, never by the visitor.
 */
export function getPageContent<S extends PageSlug>(
  slug: S,
  locale: Locale,
  draft = false,
): Promise<DataFromGlobalSlug<S> | null> {
  return findPage(slug, locale, draft) as Promise<DataFromGlobalSlug<S> | null>
}

/**
 * The gallery, newest first — the order of the panel's list. 500 is above any
 * gallery a page could carry; the limit is here because Payload's default of
 * 10 would cut it silently. `cache`, as `findPage` above: the gallery's
 * metadata and its page both read it within one request.
 */
export const getGalleryPhotos = cache((locale: Locale): Promise<GalleryPhoto[]> =>
  withPayloadSafe(
    'gallery-photos',
    async (payload) =>
      (
        await payload.find({
          collection: 'gallery-photos',
          sort: '-createdAt',
          limit: 500,
          depth: 0,
          locale,
          fallbackLocale: false,
        })
      ).docs,
    [],
  ),
)

/** The documents a booking confirms: each is asked for only once published in the form's language. */
type ConfirmedDocument = 'terms-of-participation' | 'standard-information-form'

/**
 * The text of a document a booking confirms, as it stands in `locale` — null
 * until it is published there (the form then does not ask). `label` goes into
 * the booking: which version, in force from when, in which language — the
 * version history (`versions.max: 0`) keeps that text for good.
 */
function getDocumentInForce(
  slug: ConfirmedDocument,
  locale: Locale,
): Promise<{ label: string } | null> {
  return withPayloadSafe(
    `${slug}-in-force`,
    async (payload) => {
      const doc = await payload.findGlobal({
        slug,
        locale,
        fallbackLocale: false,
        depth: 0,
      })
      if (!hasRichText(doc.content)) return null
      const { docs } = await payload.findGlobalVersions({
        slug,
        sort: '-createdAt',
        limit: 1,
        depth: 0,
      })
      const version = docs[0]
      const from = doc.effectiveFrom
        ? new Intl.DateTimeFormat('pl-PL', { timeZone: 'Europe/Warsaw' }).format(
            new Date(doc.effectiveFrom),
          )
        : 'bez daty'
      return {
        label: `wersja ${version?.id ?? '—'} z ${version?.createdAt?.slice(0, 10) ?? '—'}, obowiązuje od ${from}, język ${locale}`,
      }
    },
    null,
  )
}

/** The terms of participation a booking accepts, in `locale`. */
export function getTermsInForce(locale: Locale): Promise<{ label: string } | null> {
  return getDocumentInForce('terms-of-participation', locale)
}

/** The Standard Information Form a booking confirms having read, in `locale`. */
export function getStandardInformationFormInForce(
  locale: Locale,
): Promise<{ label: string } | null> {
  return getDocumentInForce('standard-information-form', locale)
}
