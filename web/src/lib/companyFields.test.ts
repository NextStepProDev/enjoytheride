import test from 'node:test'
import assert from 'node:assert/strict'

import {
  digitsOnly,
  isValidNip,
  isValidRegon,
  validateNip,
  validatePostalCode,
  validateRegon,
} from '@/lib/companyFields'

test('a NIP passes only with the right check digit', () => {
  // The organiser's own NIP (public in CEIDG, shown in the footer): it caught
  // swapped weights once, so a real number stays here.
  assert.equal(isValidNip('9521866126'), true)
  assert.equal(isValidNip('1234563218'), true)
  assert.equal(isValidNip('1234563219'), false)
  assert.equal(isValidNip('123456321'), false)
  assert.equal(isValidNip('12345632a8'), false)
})

test('a NIP whose checksum is 10 is never valid', () => {
  // 123456708: the weighted sum mod 11 is 10, so no last digit can match.
  for (let last = 0; last <= 9; last++) assert.equal(isValidNip(`123456708${last}`), false)
})

test('a REGON passes with 9 or 14 digits and the right check digit', () => {
  assert.equal(isValidRegon('147295903'), true)
  assert.equal(isValidRegon('147295904'), false)
  assert.equal(isValidRegon('12345678512347'), true)
  assert.equal(isValidRegon('12345678512348'), false)
  assert.equal(isValidRegon('1472959030'), false)
})

test('the panel messages: format first, then the checksum; empty passes', () => {
  for (const empty of [null, undefined, '']) {
    assert.equal(validateNip(empty), true)
    assert.equal(validateRegon(empty), true)
    assert.equal(validatePostalCode(empty), true)
  }
  assert.match(String(validateNip('123-456-32-18')), /10 cyfr/)
  assert.match(String(validateNip('1234563219')), /cyfrę kontrolną/)
  assert.equal(validateNip('1234563218'), true)
  assert.match(String(validateRegon('14729590')), /9 albo 14/)
  assert.match(String(validateRegon('147295904')), /cyfrę kontrolną/)
})

test('a postal code is 00-000', () => {
  assert.equal(validatePostalCode('04-649'), true)
  for (const bad of ['04649', '4-649', '04 649']) {
    assert.equal(typeof validatePostalCode(bad), 'string', bad)
  }
})

test('dashes and spaces are dropped before validation', () => {
  assert.equal(digitsOnly('123-456-32-18'), '1234563218')
  assert.equal(digitsOnly(' 147 295 903 '), '147295903')
  assert.equal(digitsOnly(null), null)
})
