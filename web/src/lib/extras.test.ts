import test from 'node:test'
import assert from 'node:assert/strict'

import { extraLabel, lacksOption, offeredExtras, offerKey, readExtras } from '@/lib/extras'
import type { Extra, Trip } from '@/payload-types'

const extra = (id: number, changes: Partial<Extra> = {}): Extra => ({
  id,
  name: `Extra ${id}`,
  price: 100,
  updatedAt: '',
  createdAt: '',
  ...changes,
})
const offered = (extras: Trip['extras']) => offeredExtras({ extras })
const sizes = [
  { id: 's', label: 'S' },
  { id: 'm', label: 'M' },
]

test("the trip's own price wins, 0 included; without one the list's price stands", () => {
  const prices = offered([
    { extra: extra(1), price: 250 },
    { extra: extra(2), price: 0 },
    { extra: extra(3), price: null },
  ]).map(({ price }) => price)
  assert.deepEqual(prices, [250, 0, 100])
})

test('an extra not translated, not loaded or added twice is offered once or not at all', () => {
  const untranslated = [{ id: 's', label: null as unknown as string }]
  const list = offered([
    { extra: extra(1, { name: null as unknown as string }) },
    { extra: 2 },
    { extra: extra(3, { options: untranslated }) },
    { extra: extra(4) },
    { extra: extra(4), price: 5 },
  ])
  assert.deepEqual(
    list.map(({ id, price }) => [id, price]),
    [[4, 100]],
  )
})

test('only what the trip offers is read from the form, with a known option', () => {
  const list = offered([
    { extra: extra(1, { options: sizes }) },
    { extra: extra(2, { options: sizes }) },
    { extra: extra(3) },
  ])
  const form: Record<string, string> = {
    'extra-1': 'on',
    'extra-1-option': 'm',
    'extra-2': 'on',
    'extra-2-option': 'made-up',
    'extra-3-option': 'm',
    'extra-9': 'on',
  }
  const chosen = readExtras((name) => form[name] ?? null, list)
  assert.deepEqual(chosen, [
    { id: 1, option: 'm' },
    { id: 2, option: '' },
  ])
  assert.deepEqual(
    list.map((one) => lacksOption(one, chosen)),
    [false, true, false],
  )
})

test('the label names the option only where there is one', () => {
  assert.equal(extraLabel('Bike', 'M'), 'Bike: M')
  assert.equal(extraLabel('Bike', null), 'Bike')
})

test('the offer differs when a price, the deposit, an extra or an option does', () => {
  const list = (price: number, options = sizes) =>
    offered([{ extra: extra(1, { price, options }) }])
  const trip = { price: 5000, deposit: 1000 }
  const shown = offerKey(trip, list(600))
  assert.equal(offerKey({ ...trip }, list(600)), shown)
  for (const other of [
    offerKey({ ...trip, price: 5100 }, list(600)),
    offerKey({ ...trip, deposit: null }, list(600)),
    offerKey(trip, list(650)),
    offerKey(trip, list(600, sizes.slice(1))),
    offerKey(trip, []),
  ]) {
    assert.notEqual(other, shown)
  }
})
