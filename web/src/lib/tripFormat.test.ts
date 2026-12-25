import test from 'node:test'
import assert from 'node:assert/strict'

import {
  formatDateRange,
  formatDateRangeShort,
  formatDayCount,
  formatMeasure,
  formatMonth,
  formatPrice,
  tripDays,
} from '@/lib/tripFormat'

// Spaces in Intl output are no-break; compare with them made visible.
const plain = (text: string) => text.replace(/[\u00A0\u2009\u202F]/g, ' ')

test('a date range in each language', () => {
  assert.equal(
    formatDateRange('pl', '2027-06-14T12:00:00Z', '2027-06-21T12:00:00Z'),
    '14–21 czerwca 2027',
  )
  assert.equal(
    plain(formatDateRange('pl', '2027-06-28T12:00:00Z', '2027-07-05T12:00:00Z')),
    '28 czerwca – 5 lipca 2027',
  )
  assert.match(
    formatDateRange('en', '2027-06-14T12:00:00Z', '2027-06-21T12:00:00Z'),
    /^14\s?–\s?21 June 2027$/,
  )
})

test('a short date range, for a list of trips to choose from', () => {
  assert.equal(
    formatDateRangeShort('pl', '2027-03-20T12:00:00Z', '2027-03-27T12:00:00Z'),
    '20–27.03.2027',
  )
  assert.equal(
    plain(formatDateRangeShort('pl', '2027-06-28T12:00:00Z', '2027-07-05T12:00:00Z')),
    '28.06–05.07.2027',
  )
  assert.match(
    plain(formatDateRangeShort('en', '2027-03-20T12:00:00Z', '2027-03-27T12:00:00Z')),
    /^20 ?– ?27 Mar 2027$/,
  )
  // Polish day, not UTC: 23:30 UTC on 19 March is already 20 March in Poland.
  assert.equal(
    formatDateRangeShort('pl', '2027-03-19T23:30:00Z', '2027-03-27T12:00:00Z'),
    '20–27.03.2027',
  )
})

test('dates are Polish calendar days, not UTC ones', () => {
  // 23:30 UTC on 13 June is already 14 June in Poland (summer, UTC+2).
  assert.equal(
    formatDateRange('pl', '2027-06-13T23:30:00Z', '2027-06-20T23:30:00Z'),
    '14–21 czerwca 2027',
  )
})

test('prices are whole złoty, always grouped', () => {
  assert.equal(plain(formatPrice('pl', 4990)), '4 990 zł')
  assert.equal(plain(formatPrice('pl', 14990)), '14 990 zł')
  assert.equal(plain(formatPrice('en', 14990)), 'PLN 14,990')
})

test('measures keep their unit on the same line', () => {
  assert.equal(formatMeasure('pl', 9800, 'm'), '9 800 m')
  assert.equal(formatMeasure('en', 520, 'km'), '520 km')
})

test('trip length counts both ends, across the clock change', () => {
  assert.equal(tripDays('2027-06-14T12:00:00Z', '2027-06-21T12:00:00Z'), 8)
  assert.equal(tripDays('2027-06-14T12:00:00Z', '2027-06-14T12:00:00Z'), 1)
  assert.equal(tripDays('2027-10-28T12:00:00Z', '2027-11-02T12:00:00Z'), 6)
})

test('a day count reads naturally in both languages', () => {
  assert.equal(formatDayCount('pl', 1), '1 dzień')
  assert.equal(formatDayCount('pl', 2), '2 dni')
  assert.equal(formatDayCount('pl', 8), '8 dni')
  assert.equal(formatDayCount('en', 1), '1 day')
  assert.equal(formatDayCount('en', 8), '8 days')
})

test('a finished trip’s month, by the Polish day', () => {
  assert.equal(formatMonth('pl', '2026-10-10T12:00:00Z'), 'Październik 2026')
  assert.equal(formatMonth('en', '2026-10-10T12:00:00Z'), 'October 2026')
  // 23:30 UTC on 30 September is already October in Poland.
  assert.equal(formatMonth('pl', '2026-09-30T23:30:00Z'), 'Październik 2026')
})
