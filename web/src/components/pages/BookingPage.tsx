import { HandUnderlined } from '@/components/HandUnderlined'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { BookingForm } from '@/components/BookingForm'
import { hasLocale, localePath, type Locale } from '@/i18n/config'
import { getDictionary } from '@/i18n/dictionaries'
import { bookTrip } from '@/lib/bookingAction'
import {
  bookingConsentText,
  imageConsentText,
  newsletterConsentText,
  PRIVACY_LINK_TEXT,
} from '@/lib/consent'
import { issueFormStamp } from '@/lib/formGuard'
import {
  getSiteConfig,
  getStandardInformationFormInForce,
  getTermsInForce,
  getTripBySlug,
} from '@/lib/content'
import { offeredExtras, offerKey } from '@/lib/extras'
import { hasText } from '@/lib/pageContent'
import { startOfPolishDay } from '@/lib/polishDay'
import {
  bookingPaths,
  PRIVACY_POLICY,
  STANDARD_INFORMATION_FORM,
  TERMS_OF_PARTICIPATION,
  TRIPS,
  tripPaths,
} from '@/lib/seo'
import { formatDateRange, formatPrice } from '@/lib/tripFormat'

import { PAGE_FRAME } from '../pageFrame'

type Params = Promise<{ lang: string; slug: string }>

/**
 * The booking form of one trip: `wyjazdy/[slug]/zapis` ↔ `trips/[slug]/book`
 * (stage 2, 18.12.2026). Published trips only — a draft is never bookable,
 * the preview included. Not indexed: a form is not something to find in
 * Google, the trip's page is.
 *
 * A trip that has started is closed: the page says so instead of the form.
 * A full one takes bookings onto the waiting list, and says that first.
 */
export function bookingRoute(only: Locale) {
  const accepts = (lang: string): lang is Locale => hasLocale(lang) && lang === only
  const find = async (lang: Locale, slug: string) => {
    const trip = await getTripBySlug(lang, slug)
    return trip && hasText(trip.title) ? trip : null
  }
  return {
    async generateMetadata({ params }: { params: Params }): Promise<Metadata> {
      const { lang, slug } = await params
      if (!accepts(lang)) return {}
      const trip = await find(lang, slug)
      if (!trip) return {}
      return {
        title: `${getDictionary(lang).booking.title}: ${trip.title}`,
        robots: { index: false, follow: true },
      }
    },
    async Page({ params }: { params: Params }) {
      const { lang, slug } = await params
      if (!accepts(lang)) notFound()
      const trip = await find(lang, slug)
      if (!trip) notFound()
      const t = getDictionary(lang)
      const started = new Date(trip.startDate) < startOfPolishDay(new Date())
      const full = trip.bookingStatus === 'full'
      const [siteConfig, terms, sfi] = await Promise.all([
        getSiteConfig(lang),
        getTermsInForce(lang),
        getStandardInformationFormInForce(lang),
      ])

      return (
        <main className={`${PAGE_FRAME} pt-12 pb-24 sm:pt-16`}>
          <div className="max-w-3xl">
            <Link
              href={localePath(lang, tripPaths(trip.slug)[lang])}
              className="inline-flex min-h-11 items-center text-[15px] text-accent-dark underline underline-offset-4 hover:text-ink"
            >
              ← {t.booking.back}
            </Link>
            <p className="eyebrow mt-6 text-accent-dark">{t.booking.title}</p>
            <h1 className="mt-3 text-[34px] leading-[1.05] sm:text-[48px]">
              <HandUnderlined text={trip.title} />
            </h1>
            <p className="mt-4 text-lg font-medium">
              {formatDateRange(lang, trip.startDate, trip.endDate)} ·{' '}
              {formatPrice(lang, trip.price)} {t.trips.perPerson}
            </p>

            {started ? (
              <div className="mt-10 flex flex-col items-start gap-5 rounded-card bg-surface p-6 text-lg">
                <p>{t.booking.closed}</p>
                <Link href={localePath(lang, TRIPS[lang])} className="btn text-base">
                  {t.booking.others} →
                </Link>
              </div>
            ) : (
              <>
                <p className="mt-6 max-w-2xl text-muted">{t.booking.lead}</p>
                {full && (
                  <p className="mt-6 rounded-card bg-surface p-5 font-medium">{t.booking.full}</p>
                )}
                <div className="mt-12">
                  <BookingForm
                    t={t.booking}
                    tooManyAttempts={t.forms.tooManyAttempts}
                    action={bookTrip.bind(null, lang, trip.slug)}
                    consentText={bookingConsentText(lang, siteConfig.company)}
                    imageConsentText={imageConsentText(lang, siteConfig.company)}
                    marketingConsentText={newsletterConsentText(lang, siteConfig.company)}
                    lang={lang}
                    price={trip.price}
                    extras={offeredExtras(trip).map((extra) => ({
                      ...extra,
                      charge: extra.price ? `+ ${formatPrice(lang, extra.price)}` : t.trips.free,
                    }))}
                    offer={offerKey(trip.price, siteConfig.depositPercent, offeredExtras(trip))}
                    waitlist={full}
                    depositPercent={siteConfig.depositPercent}
                    privacyLink={{
                      words: PRIVACY_LINK_TEXT[lang],
                      href: localePath(lang, PRIVACY_POLICY[lang]),
                    }}
                    termsHref={terms ? localePath(lang, TERMS_OF_PARTICIPATION[lang]) : null}
                    sfiHref={sfi ? localePath(lang, STANDARD_INFORMATION_FORM[lang]) : null}
                    stamp={issueFormStamp(process.env.PAYLOAD_SECRET ?? '', Date.now())}
                    formHref={bookingHref(lang, trip.slug)}
                  />
                </div>
              </>
            )}
          </div>
        </main>
      )
    },
  }
}

/** For the trip page's button: where to book this trip. */
export function bookingHref(lang: Locale, slug: string): string {
  return localePath(lang, bookingPaths(slug)[lang])
}
