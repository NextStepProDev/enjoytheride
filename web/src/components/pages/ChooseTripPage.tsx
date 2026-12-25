import Link from 'next/link'

import { getDictionary } from '@/i18n/dictionaries'
import { tripEyebrow, TripStatus } from '@/components/TripStatus'
import { getUpcomingTrips } from '@/lib/content'
import { hasText } from '@/lib/pageContent'
import { startOfPolishDay } from '@/lib/polishDay'
import { formatDateRange, formatDayCount, formatPrice, tripDays } from '@/lib/tripFormat'

import { bookingHref } from './BookingPage'
import { ContentPage } from './ContentPage'
import type { PageDefinition } from './pageRoute'

/**
 * `/zapisy` ↔ `/en/book` (25.12.2026): the trips one can book now, each row
 * leading straight to its form — where the header's "Zapisz się" sends a
 * visitor who has not chosen yet. The choice comes first because the price, the
 * deposit and the extras depend on it. Rows, not the list's cards: whoever is
 * here has seen the photos and is looking for a date.
 *
 * A trip that has started is left off, as its form is closed; a full one stays,
 * for the waiting list. Dynamic (the route files), so the places are counted
 * now; not indexed, like the forms themselves.
 */
export const chooseTripPage: PageDefinition = {
  async metadata(lang) {
    return {
      title: getDictionary(lang).booking.chooseTitle,
      robots: { index: false, follow: true },
    }
  },
  async render(lang) {
    const t = getDictionary(lang)
    const today = startOfPolishDay(new Date())
    const trips = (await getUpcomingTrips(lang)).filter(
      (trip) => hasText(trip.title) && new Date(trip.startDate) >= today,
    )
    return (
      <ContentPage
        lang={lang}
        heading={t.booking.choose}
        intro={trips.length > 0 ? t.booking.chooseLead : null}
        empty={false}
        wide
      >
        {trips.length === 0 ? (
          <p className="mt-10 text-muted">{t.trips.none}</p>
        ) : (
          <ul className="mt-12 border-b border-line">
            {trips.map((trip) => {
              const eyebrow = tripEyebrow(trip, lang)
              return (
                // The whole row is the link, as on `TripCard`: one link with the trip's name.
                <li
                  key={trip.id}
                  className="group press-card relative grid gap-x-8 gap-y-3 border-t border-line py-6 lg:grid-cols-[16rem_minmax(0,1fr)_10.5rem_8rem_10rem] lg:items-center"
                >
                  <p className="text-[17px] font-medium">
                    {formatDateRange(lang, trip.startDate, trip.endDate)}
                    <span className="font-normal text-muted lg:block lg:text-[15px]">
                      <span className="lg:hidden"> · </span>
                      {formatDayCount(lang, tripDays(trip.startDate, trip.endDate))}
                    </span>
                  </p>
                  <div>
                    <h2 className="text-[22px] leading-tight group-hover:text-accent-dark sm:text-[24px]">
                      <Link
                        href={bookingHref(lang, trip.slug)}
                        className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:rounded-card focus-visible:after:outline-3 focus-visible:after:outline-offset-4 focus-visible:after:outline-accent"
                      >
                        {trip.title}
                      </Link>
                    </h2>
                    {eyebrow && <p className="eyebrow mt-2 text-muted">{eyebrow}</p>}
                  </div>
                  {/* "Booking open" would say nothing here: every trip on this list is. */}
                  <div className="flex empty:max-lg:hidden">
                    {trip.bookingStatus !== 'open' && (
                      <TripStatus trip={trip} lang={lang} ended={false} />
                    )}
                  </div>
                  <div className="flex items-baseline justify-between gap-6 lg:contents">
                    <p className="font-display text-[22px] font-bold whitespace-nowrap lg:text-right">
                      {formatPrice(lang, trip.price)}
                    </p>
                    <p
                      aria-hidden="true"
                      className="font-semibold whitespace-nowrap text-accent-dark lg:text-right"
                    >
                      {trip.bookingStatus === 'full' ? t.booking.waitlist : t.booking.cta} →
                    </p>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </ContentPage>
    )
  },
}
