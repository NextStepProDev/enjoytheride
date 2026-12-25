import test from 'node:test'
import assert from 'node:assert/strict'

import {
  alternates,
  bookingTargets,
  TRANSLATED_PAGES,
  translatedPath,
  visiblePath,
} from '@/lib/seo'

test('each language points at itself as canonical and lists both, with x-default', () => {
  const paths = { pl: '/wyjazdy', en: '/trips' }
  assert.deepEqual(alternates('pl', paths), {
    canonical: '/wyjazdy',
    languages: { pl: '/wyjazdy', en: '/en/trips', 'x-default': '/wyjazdy' },
  })
  assert.equal(alternates('en', paths).canonical, '/en/trips')
})

test('a page missing in a language gets no hreflang pair to it', () => {
  const paths = { pl: '/wyjazdy/x', en: '/trips/x' }
  assert.deepEqual(alternates('pl', paths, ['pl']).languages, {
    pl: '/wyjazdy/x',
    'x-default': '/wyjazdy/x',
  })
  assert.deepEqual(alternates('en', paths, ['en']).languages, { en: '/en/trips/x' })
})

test('the language switch leads to the same page in the other language', () => {
  assert.equal(translatedPath('/o-nas', 'en'), '/en/about')
  assert.equal(translatedPath('/en/about', 'pl'), '/o-nas')
  assert.equal(translatedPath('/en/about/', 'pl'), '/o-nas')
  assert.equal(translatedPath('/faq', 'en'), '/en/faq')
  assert.equal(translatedPath('/', 'en'), '/en')
  assert.equal(translatedPath('/en', 'pl'), '/')
})

test("a trip's page switches to the same trip in the other language", () => {
  assert.equal(translatedPath('/wyjazdy/dolomity-2027', 'en'), '/en/trips/dolomity-2027')
  assert.equal(translatedPath('/en/trips/dolomity-2027', 'pl'), '/wyjazdy/dolomity-2027')
  assert.equal(translatedPath('/wyjazdy', 'en'), '/en/trips')
  // The booking form keeps the visitor on the same trip's form.
  assert.equal(translatedPath('/wyjazdy/dolomity-2027/zapis', 'en'), '/en/trips/dolomity-2027/book')
  assert.equal(translatedPath('/en/trips/dolomity-2027/book', 'pl'), '/wyjazdy/dolomity-2027/zapis')
  assert.equal(translatedPath('/wyjazdy/dolomity-2027/book', 'en'), '/en')
  // Deeper or foreign-named addresses are not trips.
  assert.equal(translatedPath('/wyjazdy/a/b', 'en'), '/en')
  assert.equal(translatedPath('/en/wyjazdy/dolomity-2027', 'pl'), '/')
})

test('"Zapisz się" leads to the list of trips, on a trip’s page to its form too', () => {
  for (const path of ['/', '/faq', '/wyjazdy', '/pl/o-nas', '/nie-ma-takiej', '/wyjazdy/a/b']) {
    assert.deepEqual(bookingTargets(path), { choose: '/zapisy', trip: null }, path)
  }
  assert.deepEqual(bookingTargets('/en/about'), { choose: '/en/book', trip: null })
  assert.deepEqual(bookingTargets('/wyjazdy/dolomity-2027'), {
    choose: '/zapisy',
    trip: '/wyjazdy/dolomity-2027/zapis',
  })
  assert.deepEqual(bookingTargets('/pl/wyjazdy/dolomity-2027/'), {
    choose: '/zapisy',
    trip: '/wyjazdy/dolomity-2027/zapis',
  })
  assert.equal(bookingTargets('/en/trips/dolomity-2027').trip, '/en/trips/dolomity-2027/book')
})

test('"Zapisz się" is gone while someone is booking: a click would lose the form', () => {
  for (const path of ['/zapisy', '/en/book', '/wyjazdy/x/zapis', '/en/trips/x/book']) {
    assert.deepEqual(bookingTargets(path), { choose: null, trip: null }, path)
  }
})

test('the list of trips to book switches language, and stays out of the sitemap', () => {
  assert.equal(translatedPath('/zapisy', 'en'), '/en/book')
  assert.equal(translatedPath('/en/book', 'pl'), '/zapisy')
  assert.ok(!TRANSLATED_PAGES.some((page) => page.pl === '/zapisy'))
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

test("the menu compares against the visitor's address, without the internal /pl", () => {
  assert.equal(visiblePath('/pl/wyjazdy/dolomity'), '/wyjazdy/dolomity')
  assert.equal(visiblePath('/pl'), '/')
  assert.equal(visiblePath('/wyjazdy'), '/wyjazdy')
  assert.equal(visiblePath('/en/trips'), '/en/trips')
  // Only the prefix as a whole segment.
  assert.equal(visiblePath('/plany'), '/plany')
})
