import test from 'node:test'
import assert from 'node:assert/strict'

import { polishDate, startOfPolishDay } from '@/lib/polishDay'

// The three ways a trip date can sit in the database, all meaning 1 December 2026 in Poland.
const DEC1_NOON_UTC = '2026-12-01T12:00:00.000Z' // the panel's dayOnly picker
const DEC1_UTC_MIDNIGHT = '2026-12-01T00:00:00.000Z' // the seed
const DEC1_POLISH_MIDNIGHT = '2026-11-30T23:00:00.000Z' // older rows
const NOV30_NOON_UTC = '2026-11-30T12:00:00.000Z' // yesterday, as the picker writes it

function onOrAfterToday(startDate: string, now: Date): boolean {
  return Date.parse(startDate) >= startOfPolishDay(now).getTime()
}

test('the Polish day begins at 23:00 UTC in winter and 22:00 UTC in summer', () => {
  assert.equal(
    startOfPolishDay(new Date('2026-12-01T10:00:00Z')).toISOString(),
    '2026-11-30T23:00:00.000Z',
  )
  assert.equal(
    startOfPolishDay(new Date('2026-07-16T10:00:00Z')).toISOString(),
    '2026-07-15T22:00:00.000Z',
  )
})

test('half past midnight in Poland is already the new Polish day, while UTC is still on yesterday', () => {
  const halfPastMidnight = new Date('2026-11-30T23:30:00Z')
  assert.equal(polishDate(halfPastMidnight), '2026-12-01')
  assert.equal(startOfPolishDay(halfPastMidnight).toISOString(), '2026-11-30T23:00:00.000Z')
})

test("yesterday's trip is no longer upcoming at 00:30 in Poland", () => {
  // With the UTC day the boundary was 2026-11-30T00:00Z, and this trip still counted.
  assert.equal(onOrAfterToday(NOV30_NOON_UTC, new Date('2026-11-30T23:30:00Z')), false)
})

test("today's trip counts however it was stored, all day long", () => {
  for (const now of ['2026-11-30T23:30:00Z', '2026-12-01T11:00:00Z', '2026-12-01T22:30:00Z']) {
    for (const start of [DEC1_NOON_UTC, DEC1_UTC_MIDNIGHT, DEC1_POLISH_MIDNIGHT]) {
      assert.equal(onOrAfterToday(start, new Date(now)), true, `${start} at ${now}`)
    }
  }
})

test('both daylight-saving switches keep the boundary on Polish midnight', () => {
  // Spring forward on Sunday 29 March 2026, fall back on Sunday 25 October 2026 — both at 01:00 UTC.
  assert.equal(
    startOfPolishDay(new Date('2026-03-29T12:00:00Z')).toISOString(),
    '2026-03-28T23:00:00.000Z',
  )
  assert.equal(
    startOfPolishDay(new Date('2026-03-30T12:00:00Z')).toISOString(),
    '2026-03-29T22:00:00.000Z',
  )
  assert.equal(
    startOfPolishDay(new Date('2026-10-25T12:00:00Z')).toISOString(),
    '2026-10-24T22:00:00.000Z',
  )
  assert.equal(
    startOfPolishDay(new Date('2026-10-26T12:00:00Z')).toISOString(),
    '2026-10-25T23:00:00.000Z',
  )
})
