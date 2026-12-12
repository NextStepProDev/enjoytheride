import test from 'node:test'
import assert from 'node:assert/strict'

import { LOCALES } from '@/i18n/config'
import { getDictionary } from '@/i18n/dictionaries/index'

/** Every leaf of a nested object as `a.b.c`. */
function leaves(value: unknown, prefix = ''): [string, unknown][] {
  if (typeof value !== 'object' || value === null) return [[prefix, value]]
  return Object.entries(value).flatMap(([key, v]) => leaves(v, prefix ? `${prefix}.${key}` : key))
}

// The types already force the same keys; this catches what types cannot —
// an empty string left as a "translate later" placeholder.
test('every interface text is filled in, in every language', () => {
  for (const locale of LOCALES) {
    for (const [key, text] of leaves(getDictionary(locale))) {
      assert.equal(typeof text, 'string', `${locale}: ${key} is not text`)
      assert.notEqual((text as string).trim(), '', `${locale}: ${key} is empty`)
    }
  }
})

test('both languages have exactly the same keys', () => {
  const keys = (locale: (typeof LOCALES)[number]) =>
    leaves(getDictionary(locale))
      .map(([k]) => k)
      .sort()
  assert.deepEqual(keys('en'), keys('pl'))
})
