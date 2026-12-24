import test from 'node:test'
import assert from 'node:assert/strict'

import {
  validateDeposit,
  validatePlaces,
  validateWholeAmount,
  validateWholeMeasure,
} from '@/lib/tripFields'

test('an amount is whole złoty, zero or more; empty is left to `required`', () => {
  for (const ok of [0, 1, 4990, null, undefined, '']) assert.equal(validateWholeAmount(ok), true)
  for (const bad of [-1, 4990.5, Number.NaN, '4990']) {
    assert.equal(typeof validateWholeAmount(bad), 'string', String(bad))
  }
})

test('the deposit may equal the price but not exceed it', () => {
  assert.equal(validateDeposit(1000, 4990), true)
  assert.equal(validateDeposit(4990, 4990), true)
  assert.match(String(validateDeposit(5000, 4990)), /wyższa niż cena/)
})

test('a deposit is checked on its own when the price is still empty (a draft)', () => {
  assert.equal(validateDeposit(1000, null), true)
  assert.equal(typeof validateDeposit(10.5, null), 'string')
  assert.equal(validateDeposit(null, 4990), true)
})

test('places are a whole number, at least one', () => {
  for (const ok of [1, 12, null]) assert.equal(validatePlaces(ok), true)
  for (const bad of [0, -3, 2.5]) assert.equal(typeof validatePlaces(bad), 'string', String(bad))
})

test('distance and climbing are whole and never negative', () => {
  for (const ok of [0, 420, null]) assert.equal(validateWholeMeasure(ok), true)
  for (const bad of [-1, 1.5]) assert.equal(typeof validateWholeMeasure(bad), 'string')
})

test('an empty required field is refused: a custom check replaces the built-in one', () => {
  for (const check of [validateWholeAmount, validatePlaces]) {
    assert.equal(typeof check(null, { required: true }), 'string')
    assert.equal(check(null, { required: false }), true)
  }
  assert.equal(validateWholeAmount(0, { required: true }), true)
})
