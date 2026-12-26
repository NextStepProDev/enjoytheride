import assert from 'node:assert/strict'

import type { Booking } from '@/payload-types'

import { cleanup, email, makeTrip, outbox, payload, test } from './harness'

/**
 * "Zwolniło się miejsce" (from abcwspinania): Agata hears when a trip with
 * a waiting list has a place again — and only then. Nobody is moved up.
 */

const OWNER = email('waitlist-owner')

async function asOwner(fn: () => Promise<void>) {
  const before = process.env.ADMIN_NOTIFY_EMAIL
  process.env.ADMIN_NOTIFY_EMAIL = OWNER
  try {
    await fn()
  } finally {
    process.env.ADMIN_NOTIFY_EMAIL = before
  }
}

let n = 0

async function booked(tripId: number, status: Booking['status'], name: string) {
  const booking = await payload.create({
    collection: 'bookings',
    data: {
      trip: tripId,
      status,
      firstName: name,
      lastName: 'Rezerwowa',
      email: email(`wl-${++n}`),
      phone: `+48 600 000 ${String(n).padStart(3, '0')}`,
      consentText: '[test]',
      locale: 'pl',
    },
    overrideAccess: true,
  })
  cleanup(() =>
    payload.delete({
      collection: 'bookings',
      where: { id: { equals: booking.id } },
      overrideAccess: true,
    }),
  )
  return booking
}

const setStatus = (id: number, status: Booking['status']) =>
  payload.update({ collection: 'bookings', id, data: { status }, overrideAccess: true })

/** The freed-place emails for this trip since `from`. */
const notices = (title: string, from: number) =>
  outbox
    .slice(from)
    .filter((m) => m.to === OWNER && m.subject.startsWith('Zwolniło się miejsce'))
    // "…, <dates>": trip 1 must not match trip 11.
    .filter((m) => m.subject.includes(`${title},`))

test('waitlist: a cancellation or a deletion on a full trip tells Agata who waits, in order', async () => {
  await asOwner(async () => {
    const trip = await makeTrip(true, { places: 2 })
    const anna = await booked(trip.id, 'new', 'Anna')
    const bartek = await booked(trip.id, 'new', 'Bartek')
    const celina = await booked(trip.id, 'waitlist', 'Celina')
    await booked(trip.id, 'waitlist', 'Damian')

    let from = outbox.length
    await setStatus(anna.id, 'cancelled')
    const [first, ...more] = notices(trip.title!, from)
    assert.ok(first, 'no email after the cancellation')
    assert.equal(more.length, 0)
    assert.match(first.text, /Wolne miejsca: 1/)
    assert.match(
      first.text,
      /1\. na liście: Celina Rezerwowa, \+48 600 000 \d{3}, .*\n2\. na liście: Damian/,
    )
    assert.match(first.text, new RegExp(`/admin/collections/trips/${trip.id}`))
    assert.match(first.text, /ustaw status „rezygnacja”/, 'how the trip opens again')

    // Along the path, or the waiting list itself moving: nothing new.
    from = outbox.length
    await setStatus(bartek.id, 'deposit')
    await setStatus(celina.id, 'new') // Agata promotes Celina: full again
    assert.equal(notices(trip.title!, from).length, 0)

    // A booking with a place deleted while Damian waits.
    from = outbox.length
    await payload.delete({ collection: 'bookings', id: bartek.id, overrideAccess: true })
    const [afterDelete] = notices(trip.title!, from)
    assert.ok(afterDelete, 'no email after the deletion')
    assert.match(afterDelete.text, /1\. na liście: Damian/)
    assert.doesNotMatch(afterDelete.text, /Celina/)
  })
})

test('waitlist: nobody waiting, or no ADMIN_NOTIFY_EMAIL — no email', async () => {
  const trip = await makeTrip(true, { places: 1 })
  const solo = await booked(trip.id, 'new', 'Solo')
  const from = outbox.length
  await asOwner(() => setStatus(solo.id, 'cancelled').then(() => undefined))
  const other = await makeTrip(true, { places: 1 })
  const held = await booked(other.id, 'new', 'Ela')
  await booked(other.id, 'waitlist', 'Franek')
  const before = process.env.ADMIN_NOTIFY_EMAIL
  delete process.env.ADMIN_NOTIFY_EMAIL
  try {
    await setStatus(held.id, 'cancelled')
  } finally {
    if (before !== undefined) process.env.ADMIN_NOTIFY_EMAIL = before
  }
  assert.equal(
    outbox.slice(from).filter((m) => m.subject.startsWith('Zwolniło się miejsce')).length,
    0,
  )
})

test('waitlist: more places, or "Brak miejsc" lifted — once published, not on a draft', async () => {
  await asOwner(async () => {
    const trip = await makeTrip(true, { places: 1 })
    await booked(trip.id, 'new', 'Gosia')
    await booked(trip.id, 'waitlist', 'Henryk')

    let from = outbox.length
    await payload.update({
      collection: 'trips',
      id: trip.id,
      data: { places: 2 },
      draft: true,
      overrideAccess: true,
    })
    assert.equal(notices(trip.title!, from).length, 0, 'a draft gives nobody a place')

    await payload.update({
      collection: 'trips',
      id: trip.id,
      data: { places: 2, _status: 'published' },
      overrideAccess: true,
    })
    const [published] = notices(trip.title!, from)
    assert.ok(published, 'no email after publishing more places')
    assert.match(published.text, /1\. na liście: Henryk/)

    // Agata's own "Brak miejsc", then lifted.
    const closed = await makeTrip(true, { places: 5 })
    await payload.update({
      collection: 'trips',
      id: closed.id,
      data: { bookingStatus: 'full', _status: 'published' },
      overrideAccess: true,
    })
    const jan = await booked(closed.id, 'new', 'Jan')
    await booked(closed.id, 'waitlist', 'Iza')
    // Closed by Agata: a cancellation frees nothing she has to act on.
    from = outbox.length
    await setStatus(jan.id, 'cancelled')
    assert.equal(notices(closed.title!, from).length, 0, 'the trip is closed by hand')
    await payload.update({
      collection: 'trips',
      id: closed.id,
      data: { bookingStatus: 'open', _status: 'published' },
      overrideAccess: true,
    })
    assert.equal(notices(closed.title!, from).length, 1)
  })
})

test('waitlist: one save of several trips never lends one trip’s past to another', async () => {
  await asOwner(async () => {
    const seen = await makeTrip(true, { places: 1 })
    // Never published: its first publication frees nothing.
    const fresh = await makeTrip(false, { places: 1 })
    await booked(fresh.id, 'new', 'Kamil')
    await booked(fresh.id, 'waitlist', 'Lena')
    const from = outbox.length
    await payload.update({
      collection: 'trips',
      where: { id: { in: [seen.id, fresh.id] } },
      sort: 'id',
      data: { places: 2, _status: 'published' },
      overrideAccess: true,
    })
    assert.equal(notices(fresh.title!, from).length, 0, 'the first publication announced a place')
  })
})
