import assert from 'node:assert/strict'
import { test } from 'node:test'

import { CONTRACT_RETENTION_YEARS, UNREALISED_BOOKING_MONTHS } from '@/lib/privacy'
import {
  bookingRetentionCutoffs,
  expiredBookingsWhere,
  msUntilDailySweep,
  RETAINED_AS_CONTRACT,
} from '@/lib/retention'

const NOW = new Date('2027-06-15T10:00:00.000Z') // 12:00 in Poland (summer)

test('retention: a booking with a contract waits years, one without waits months', () => {
  const { contract, noContract } = bookingRetentionCutoffs(NOW)
  // Counted from the start of the Polish day, so a run at 04:00 and one at
  // 23:00 agree on which trips are past.
  assert.equal(contract, '2024-06-14T22:00:00.000Z', `${CONTRACT_RETENTION_YEARS} years back`)
  assert.equal(noContract, '2026-06-14T22:00:00.000Z', `${UNREALISED_BOOKING_MONTHS} months back`)
  // A cancellation may still bring claims (fees, refunds): kept as a contract.
  assert.deepEqual([...RETAINED_AS_CONTRACT].sort(), ['cancelled', 'deposit', 'paid'])
})

test('retention: the query skips what is already anonymised and splits by status', () => {
  const where = JSON.stringify(expiredBookingsWhere(NOW))
  assert.match(where, /"anonymizedAt":\{"exists":false\}/)
  assert.match(where, /"trip\.endDate":\{"less_than":"2024-06-14T22:00:00\.000Z"\}/)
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
