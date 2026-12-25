import test from 'node:test'
import assert from 'node:assert/strict'

import { depositLabel, depositOf, validateDepositPercent } from '@/lib/deposit'

const plain = (text: string) => text.replace(/\u00A0/g, ' ')

test('the deposit is a percent of the whole price, in whole złoty', () => {
  assert.equal(depositOf(6990, 30), 2097)
  assert.equal(depositOf(4990 + 750 + 900, 30), 1992)
  assert.equal(depositOf(695, 30), 209, '208.50 goes up')
  assert.equal(depositOf(6990, 0), 0)
  assert.equal(depositOf(6990, 100), 6990)
  for (let price = 0; price <= 20_000; price += 7) {
    for (const percent of [1, 15, 30, 33, 99]) {
      const deposit = depositOf(price, percent)
      assert.ok(Number.isInteger(deposit) && deposit <= price, `${percent}% of ${price}`)
    }
  }
})

test('the label names the percent only where it gives the amount', () => {
  const label = (deposit: number, percent?: number | null, price = 6990) =>
    plain(depositLabel('pl', { price, deposit, percent }))
  assert.equal(label(2097, 30), '30% (2 097 zł)')
  assert.equal(label(1000), '1 000 zł', 'a booking from before the percent')
  assert.equal(label(1000, null), '1 000 zł')
  assert.equal(label(2097, 30, 6490), '2 097 zł', 'the price was changed by hand')
  assert.equal(
    plain(depositLabel('en', { price: 6990, deposit: 2097, percent: 30 })),
    '30% (PLN 2,097)',
  )
})

test('the percent in the panel: whole, 0 to 100, never empty', () => {
  for (const ok of [0, 30, 100]) assert.equal(validateDepositPercent(ok), true)
  for (const bad of [-1, 101, 12.5, '30', null, undefined, '']) {
    assert.equal(typeof validateDepositPercent(bad), 'string', String(bad))
  }
})
