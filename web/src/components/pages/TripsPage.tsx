import { getDictionary } from '@/i18n/dictionaries'
import { TripCard } from '@/components/TripCard'
import { getUpcomingTrips } from '@/lib/content'
import { hasText } from '@/lib/pageContent'
import { TRIPS } from '@/lib/seo'

import { ContentPage } from './ContentPage'
import { contentMetadata, type PageDefinition } from './pageRoute'

/**
 * "Wyjazdy" ↔ "Trips" — published trips that have not ended (Polish day,
 * rule 25), soonest first. A trip with no title in this language is not
 * translated yet and is left off. No filters: a handful of trips, and dense
 * filter bars are one of the things Agata disliked.
 *
 * Never `noindex`: with no trips the page still says "new dates soon" and
 * stays the address people share.
 */
export const tripsPage: PageDefinition = {
  async metadata(lang) {
    return contentMetadata(lang, TRIPS, getDictionary(lang).trips.heading, { empty: false })
  },
  async render(lang) {
    const t = getDictionary(lang).trips
    const trips = (await getUpcomingTrips(lang)).filter((trip) => hasText(trip.title))
    return (
      <ContentPage lang={lang} heading={t.heading} empty={false} wide>
        {trips.length === 0 ? (
          <p className="mt-10 text-neutral-600">{t.none}</p>
        ) : (
          <ul className="mt-10 grid gap-10 sm:grid-cols-2 lg:grid-cols-3">
            {trips.map((trip) => (
              <li key={trip.id}>
                <TripCard trip={trip} lang={lang} />
              </li>
            ))}
          </ul>
        )}
      </ContentPage>
    )
  },
}
