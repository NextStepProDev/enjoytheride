import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  CONTACT_MESSAGE_MONTHS,
  CONTRACT_RETENTION_YEARS,
  DELIVERY_RECORD_MONTHS,
  UNREALISED_BOOKING_MONTHS,
} from '@/lib/privacy'
import {
  bookingRetentionCutoffs,
  expiredBookingsWhere,
  expiredDeliveriesWhere,
  expiredMessagesWhere,
  expiredNewsletterProofWhere,
  msUntilDailySweep,
  RETAINED_AS_CONTRACT,
  stalePendingNewsletterWhere,
} from '@/lib/retention'

const NOW = new Date('2027-06-15T10:00:00.000Z') // 12:00 in Poland (summer)

test('retention: a booking with a contract waits years, one without waits months', () => {
  const { contract, noContract } = bookingRetentionCutoffs(NOW)
  // Counted from the start of the Polish day, so a run at 04:00 and one at
  // 23:00 agree on which trips are past.
  // Up to the end of the year (art. 118 KC): midnight of 1.01.2024 in Poland.
  assert.equal(contract, '2023-12-31T23:00:00.000Z', `${CONTRACT_RETENTION_YEARS} years back`)
  assert.equal(noContract, '2026-06-14T22:00:00.000Z', `${UNREALISED_BOOKING_MONTHS} months back`)
  // A cancellation may still bring claims (fees, refunds): kept as a contract.
  assert.deepEqual([...RETAINED_AS_CONTRACT].sort(), ['cancelled', 'deposit', 'paid'])
})

test('retention: the query skips what is already anonymised and splits by status', () => {
  const where = JSON.stringify(expiredBookingsWhere(NOW))
  assert.match(where, /"anonymizedAt":\{"exists":false\}/)
  assert.match(where, /"trip\.endDate":\{"less_than":"2023-12-31T23:00:00\.000Z"\}/)
  assert.match(where, /"trip\.endDate":\{"less_than":"2026-06-14T22:00:00\.000Z"\}/)
  assert.match(where, /"status":\{"in":\["deposit","paid","cancelled"\]\}/)
  assert.match(where, /"status":\{"not_in":\["deposit","paid","cancelled"\]\}/)
})

test('retention: the sweep runs at 04:00 Polish time, never twice in a morning', () => {
  const at = (iso: string) => new Date(iso)
  // Summer (UTC+2): 04:00 = 02:00 UTC.
  assert.equal(msUntilDailySweep(at('2027-06-15T01:00:00.000Z')), 60 * 60 * 1000)
  // Just past: tomorrow.
  assert.equal(msUntilDailySweep(at('2027-06-15T02:00:30.000Z')), 24 * 3600 * 1000 - 30_000)
  // Winter (UTC+1): 04:00 = 03:00 UTC.
  assert.equal(msUntilDailySweep(at('2027-01-10T02:00:00.000Z')), 60 * 60 * 1000)
  // A timer firing a moment early does not schedule the same 04:00 again.
  assert.ok(msUntilDailySweep(at('2027-06-15T01:59:59.500Z')) > 23 * 3600 * 1000)
})

test('retention: a contract is kept until 31 December of the third year after the trip (art. 118 KC)', () => {
  // A trip ended on 5.01.2027 (stored as the Polish midnight that day).
  const end = '2027-01-04T23:00:00.000Z'
  const past = (now: string) => end < bookingRetentionCutoffs(new Date(now)).contract
  assert.equal(past('2030-01-05T10:00:00.000Z'), false, 'three years to the day: still kept')
  assert.equal(past('2030-12-31T22:30:00.000Z'), false, '23:30 on 31.12.2030 in Poland: still kept')
  assert.equal(past('2030-12-31T23:30:00.000Z'), true, '00:30 on 1.01.2031 in Poland: past')
  // The last day of a year: the same end of the period, not a year more.
  const lastDay = '2027-12-30T23:00:00.000Z' // 31.12.2027
  assert.equal(lastDay < bookingRetentionCutoffs(new Date('2030-12-31T12:00:00Z')).contract, false)
  assert.equal(lastDay < bookingRetentionCutoffs(new Date('2031-01-01T12:00:00Z')).contract, true)
})

test('retention: newsletter — 7 days to confirm, proof of withdrawal for 3 years', () => {
  const now = new Date('2027-06-15T10:00:00.000Z')
  const never = JSON.stringify(stalePendingNewsletterWhere(now, false))
  assert.match(never, /"status":\{"equals":"pending"\}/)
  // From the latest sign-up's consent, not the address's first row.
  assert.match(never, /"consentDate":\{"less_than":"2027-06-08T10:00:00\.000Z"\}/)
  assert.match(never, /"confirmedAt":\{"exists":false\}/)
  assert.match(
    JSON.stringify(stalePendingNewsletterWhere(now, true)),
    /"confirmedAt":\{"exists":true\}/,
  )
  const proof = JSON.stringify(expiredNewsletterProofWhere(now))
  assert.match(proof, /"status":\{"equals":"unsubscribed"\}/)
  assert.match(proof, /"unsubscribedAt":\{"less_than":"2024-06-15T10:00:00\.000Z"\}/)
})

test('retention: a contact message is deleted 12 months after it was sent', () => {
  assert.equal(CONTACT_MESSAGE_MONTHS, 12, 'the technical note for Agata says 12 months')
  assert.deepEqual(expiredMessagesWhere(NOW), {
    createdAt: { less_than: '2026-06-15T10:00:00.000Z' },
  })
})

test('retention: a broadcast delivery row (an address) is deleted 12 months after it was made', () => {
  assert.equal(DELIVERY_RECORD_MONTHS, 12, 'the technical note for Agata must say so too')
  assert.deepEqual(expiredDeliveriesWhere(NOW), {
    and: [
      { createdAt: { less_than: '2026-06-15T10:00:00.000Z' } },
      { status: { not_equals: 'pending' } },
    ],
  })
})

test('retention: a delivery still pending (a broadcast in progress) is never deleted, however old', () => {
  const where = JSON.stringify(expiredDeliveriesWhere(NOW))
  assert.match(where, /"status":\{"not_equals":"pending"\}/)
})
