import assert from 'node:assert/strict'

import { ANONYMIZED_NAME, anonymizeExpiredBookings } from '@/lib/dailySweep'
import type { Booking } from '@/payload-types'

import { cleanup, email, http, makeAdmin, makeTrip, payload, test } from './harness'

/**
 * The nightly sweep keeps what the privacy policy promises: a booking
 * without a contract goes 12 months after its trip, one with a contract
 * (deposit, paid, cancelled) to 31 December of the third year after —
 * anonymised, not deleted.
 */

const DAY = 86_400_000

/** A trip that ended `daysAgo` days ago (a week long). */
async function pastTrip(daysAgo: number) {
  const end = Date.now() - daysAgo * DAY
  return makeTrip(true, {
    startDate: new Date(end - 7 * DAY).toISOString(),
    endDate: new Date(end).toISOString(),
  })
}

let bookingNumber = 0

async function booked(tripId: number, status: Booking['status'], name: string) {
  const booking = await payload.create({
    collection: 'bookings',
    data: {
      trip: tripId,
      status,
      firstName: name,
      lastName: 'Retencja',
      email: email(`ret-${++bookingNumber}`),
      phone: '+48 600 100 200',
      birthDate: '1990-03-01T12:00:00.000Z',
      street: 'ul. Długa 5',
      houseNumber: '5',
      apartmentNumber: '2',
      postalCode: '00-001',
      city: 'Warszawa',
      country: 'Polska',
      emergencyName: 'Ktoś Bliski',
      emergencyPhone: '+48 600 200 300',
      invoiceName: 'Firma Testowa',
      invoiceStreet: 'ul. Biznesowa 1',
      invoicePostalCode: '00-002',
      invoiceCity: 'Warszawa',
      invoiceNip: '1234563218',
      discountCode: 'LATO',
      imageConsentText: '[test] wizerunek',
      imageConsentDate: new Date().toISOString(),
      imageConsentWithdrawnAt: new Date().toISOString(),
      companion: 'Ktoś',
      source: 'instagram',
      message: 'Wiadomość',
      notes: 'Notatka',
      consentText: '[test] potwierdzenie',
      consentDate: new Date().toISOString(),
      locale: 'pl',
    },
    overrideAccess: true,
  })
  cleanup(() => payload.delete({ collection: 'bookings', id: booking.id, overrideAccess: true }))
  return booking
}

const tripId = (trip: Booking['trip']) => (typeof trip === 'object' ? trip.id : trip)

const reread = (id: number) =>
  payload.findByID({ collection: 'bookings', id, depth: 0, overrideAccess: true })

test('retention: past bookings are anonymised on time, by status, and only once', async () => {
  const fourYears = await pastTrip(4 * 365)
  const thirteenMonths = await pastTrip(400)
  const elevenMonths = await pastTrip(330)

  const gone = [
    await booked(fourYears.id, 'paid', 'Opłacony4l'),
    await booked(fourYears.id, 'cancelled', 'Rezygnacja4l'),
    await booked(thirteenMonths.id, 'new', 'Zgłoszony13m'),
    await booked(thirteenMonths.id, 'waitlist', 'Rezerwowy13m'),
  ]
  const kept = [
    await booked(thirteenMonths.id, 'deposit', 'Zaliczka13m'),
    await booked(thirteenMonths.id, 'cancelled', 'Rezygnacja13m'),
    await booked(elevenMonths.id, 'new', 'Zgłoszony11m'),
  ]

  const count = await anonymizeExpiredBookings(payload)
  assert.ok(count >= gone.length, `anonymised ${count}`)

  for (const before of gone) {
    const after = await reread(before.id)
    assert.ok(after.anonymizedAt, `${before.firstName}: not anonymised`)
    assert.equal(after.fullName, ANONYMIZED_NAME)
    assert.equal(after.firstName, '')
    assert.equal(after.lastName, '')
    for (const field of [
      'email',
      'phone',
      'birthDate',
      'street',
      'houseNumber',
      'apartmentNumber',
      'postalCode',
      'city',
      'country',
      'emergencyName',
      'emergencyPhone',
      'invoiceName',
      'invoiceStreet',
      'invoicePostalCode',
      'invoiceCity',
      'invoiceNip',
      'imageConsentText',
      'imageConsentDate',
      'imageConsentWithdrawnAt',
      'companion',
      'message',
      'notes',
      'consentText',
      'consentDate',
    ] as const) {
      assert.equal(after[field] ?? null, null, `${before.firstName}: ${field} kept`)
    }
    // The organiser's numbers stay.
    assert.equal(after.status, before.status)
    assert.equal(after.price, before.price)
    assert.equal(after.locale, 'pl')
    // The policy promises it: the answer stays, for the statistics.
    assert.equal(after.source, 'instagram', `${before.firstName}: "Skąd o nas wiesz?" lost`)
    // A code names nobody, like the answer: it stays for the statistics.
    assert.equal(after.discountCode, 'LATO', `${before.firstName}: discount code lost`)
    assert.equal(tripId(after.trip), tripId(before.trip))
  }
  for (const before of kept) {
    const after = await reread(before.id)
    assert.equal(after.anonymizedAt ?? null, null, `${before.firstName}: anonymised too early`)
    assert.equal(after.email, before.email)
    assert.equal(after.fullName, before.fullName)
  }

  // Once: a second night finds nothing of these.
  const stamp = (await reread(gone[0]!.id)).anonymizedAt
  await anonymizeExpiredBookings(payload)
  assert.equal((await reread(gone[0]!.id)).anonymizedAt, stamp)

  // The Excel list leaves out who is gone.
  const admin = await makeAdmin()
  const csv = await (
    await http(`/api/trips/${thirteenMonths.id}/export`, { token: admin.token })
  ).text()
  assert.ok(csv.includes('Zaliczka13m') && csv.includes('Rezygnacja13m'))
  assert.ok(!csv.includes(ANONYMIZED_NAME), 'an anonymised row in the export')
  assert.equal(csv.trimEnd().split('\r\n').length, 3, 'header + the two kept')
})
