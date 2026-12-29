import test from 'node:test'
import assert from 'node:assert/strict'

import {
  validateMinParticipants,
  validateDifficulty,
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

test('places are a whole number, at least one', () => {
  for (const ok of [1, 12, null]) assert.equal(validatePlaces(ok), true)
  for (const bad of [0, -3, 2.5]) assert.equal(typeof validatePlaces(bad), 'string', String(bad))
})

test('the minimum of participants: optional, whole, never above the places', () => {
  for (const ok of [null, undefined, '', 1, 8, 12]) {
    assert.equal(validateMinParticipants(ok, 12), true, String(ok))
  }
  for (const bad of [0, -1, 7.5, '8']) {
    assert.equal(typeof validateMinParticipants(bad, 12), 'string', String(bad))
  }
  assert.match(String(validateMinParticipants(13, 12)), /niż liczba miejsc/)
  assert.equal(validateMinParticipants(8, null), true, 'a draft with no places yet')
})

test('the difficulty: a whole step from 1 to 5, or none', () => {
  for (const ok of [1, 3, 5, null, undefined, '']) assert.equal(validateDifficulty(ok), true)
  for (const bad of [0, 6, 2.5, -1, '3', Number.NaN]) {
    assert.equal(typeof validateDifficulty(bad), 'string', String(bad))
  }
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
