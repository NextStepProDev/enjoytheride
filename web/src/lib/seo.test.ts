import test from 'node:test'
import assert from 'node:assert/strict'

import { alternates, TRANSLATED_PAGES, translatedPath } from '@/lib/seo'

test('each language points at itself as canonical and lists both, with x-default', () => {
  const paths = { pl: '/wyjazdy', en: '/trips' }
  assert.deepEqual(alternates('pl', paths), {
    canonical: '/wyjazdy',
    languages: { pl: '/wyjazdy', en: '/en/trips', 'x-default': '/wyjazdy' },
  })
  assert.equal(alternates('en', paths).canonical, '/en/trips')
})

test('the language switch leads to the same page in the other language', () => {
  assert.equal(translatedPath('/o-nas', 'en'), '/en/about')
  assert.equal(translatedPath('/en/about', 'pl'), '/o-nas')
  assert.equal(translatedPath('/en/about/', 'pl'), '/o-nas')
  assert.equal(translatedPath('/faq', 'en'), '/en/faq')
  assert.equal(translatedPath('/', 'en'), '/en')
  assert.equal(translatedPath('/en', 'pl'), '/')
})

test('the switch tolerates the internal /pl prefix', () => {
  assert.equal(translatedPath('/pl/o-nas', 'en'), '/en/about')
  assert.equal(translatedPath('/pl', 'en'), '/en')
})

test('an untranslated address switches to the home page of the other language', () => {
  assert.equal(translatedPath('/nie-ma-takiej-strony', 'en'), '/en')
  assert.equal(translatedPath('/en/about', 'en'), '/en/about')
  // The Polish name under /en is a 404, not the English page.
  assert.equal(translatedPath('/en/o-nas', 'pl'), '/')
})

test('no two pages share an address within a language', () => {
  for (const locale of ['pl', 'en'] as const) {
    const paths = TRANSLATED_PAGES.map((page) => page[locale])
    assert.equal(new Set(paths).size, paths.length, `duplicate address in ${locale}`)
  }
})
