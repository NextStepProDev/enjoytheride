import assert from 'node:assert/strict'

import { getTripBySlug, getUpcomingTrips } from '@/lib/content'
import { startOfPolishDay } from '@/lib/polishDay'

import { makeTrip, payload, tag, test } from './harness'

/**
 * The trip model (stage 1): what the site lists, and what the panel refuses.
 * The site reads through `lib/content.ts`, so that is what is called here.
 */

const DAY = 86_400_000

test('trips: the list holds published trips that have not ended, by the Polish day', async () => {
  const upcoming = await makeTrip(true)
  const draft = await makeTrip(false)
  const todayStart = startOfPolishDay(new Date()).getTime()
  // Ends today (noon UTC of the Polish day, as the dayOnly picker stores it): still listed.
  const endsToday = await makeTrip(true, {
    startDate: new Date(todayStart - 5 * DAY).toISOString(),
    endDate: new Date(todayStart + 12 * 3_600_000).toISOString(),
  })
  // Ended yesterday: gone, even though it is less than 24 hours ago.
  const endedYesterday = await makeTrip(true, {
    startDate: new Date(todayStart - 6 * DAY).toISOString(),
    endDate: new Date(todayStart - 3_600_000).toISOString(),
  })

  const ids = (await getUpcomingTrips('pl')).map((trip) => trip.id)
  assert.ok(ids.includes(upcoming.id), 'upcoming trip missing')
  assert.ok(ids.includes(endsToday.id), 'a trip on its last day dropped off')
  assert.ok(!ids.includes(draft.id), 'draft listed')
  assert.ok(!ids.includes(endedYesterday.id), 'finished trip listed')
})

test('trips: one trip by slug — published only, past ones too', async () => {
  const draft = await makeTrip(false)
  const past = await makeTrip(true, {
    startDate: new Date(Date.now() - 40 * DAY).toISOString(),
    endDate: new Date(Date.now() - 33 * DAY).toISOString(),
  })
  assert.equal(await getTripBySlug('pl', draft.slug), null)
  assert.equal((await getTripBySlug('pl', past.slug))?.id, past.id)
  assert.equal(await getTripBySlug('pl', `${tag}-no-such-trip`), null)
})

test('trips: no silent Polish fallback on /en', async () => {
  const trip = await makeTrip(true)
  const english = await getTripBySlug('en', trip.slug)
  assert.equal(english?.id, trip.id)
  assert.equal(english?.title ?? null, null, 'English title should be empty, not the Polish one')
})

test('trips: the panel refuses a deposit above the price and a fractional price', async () => {
  const trip = await makeTrip(true)
  await assert.rejects(
    payload.update({
      collection: 'trips',
      id: trip.id,
      data: { deposit: 6000 },
      overrideAccess: true,
    }),
    /Zaliczka/,
  )
  await assert.rejects(
    payload.update({
      collection: 'trips',
      id: trip.id,
      data: { price: 4990.5 },
      overrideAccess: true,
    }),
    /Cena \(zł\)/,
  )
  await assert.rejects(
    payload.update({ collection: 'trips', id: trip.id, data: { places: 0 }, overrideAccess: true }),
    /Liczba miejsc/,
  )
})
