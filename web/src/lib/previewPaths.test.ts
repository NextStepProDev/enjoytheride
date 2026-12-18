import test from 'node:test'
import assert from 'node:assert/strict'

import {
  isTripSlug,
  pagePreviewUrl,
  previewExitUrl,
  previewTarget,
  safeReturnPath,
  tripPreviewTarget,
  tripPreviewUrl,
} from '@/lib/previewPaths'

test('the panel button gets a preview URL only for a valid slug', () => {
  assert.equal(
    tripPreviewUrl('dolomity-2027', 'en'),
    '/api/draft-preview?slug=dolomity-2027&locale=en',
  )
  assert.equal(
    tripPreviewUrl('dolomity-2027', 'de'),
    '/api/draft-preview?slug=dolomity-2027&locale=pl',
  )
  assert.equal(tripPreviewUrl('', 'pl'), null)
  assert.equal(tripPreviewUrl(undefined, 'pl'), null)
  assert.equal(tripPreviewUrl('Dolomity 2027', 'pl'), null)
})

test('slugs follow the panel field rule', () => {
  assert.ok(isTripSlug('a-1'))
  assert.ok(!isTripSlug('-a'))
  assert.ok(!isTripSlug('a--b'))
  assert.ok(!isTripSlug('../admin'))
})

test('the preview lands on the visible trip address in each language', () => {
  assert.equal(tripPreviewTarget('alpy', 'pl'), '/wyjazdy/alpy')
  assert.equal(tripPreviewTarget('alpy', 'en'), '/en/trips/alpy')
})

test('the exit link returns only to a path on this site', () => {
  assert.equal(safeReturnPath('/wyjazdy/alpy'), '/wyjazdy/alpy')
  assert.equal(safeReturnPath('//evil.example'), '/')
  assert.equal(safeReturnPath('/\\evil.example'), '/')
  assert.equal(safeReturnPath('https://evil.example'), '/')
  assert.equal(safeReturnPath(null), '/')
  // Browsers drop tabs and newlines while parsing a URL: "/\t/x" becomes "//x".
  assert.equal(safeReturnPath('/\t/evil.example'), '/')
  assert.equal(safeReturnPath('/\n/evil.example'), '/')
  assert.equal(safeReturnPath('/ /evil.example'), '/')
  assert.equal(safeReturnPath('/a\\b'), '/')
  // A control character would make the Location header throw (a 500, not a redirect).
  assert.equal(safeReturnPath('/a\u0000b'), '/')
  assert.equal(safeReturnPath('/a\u007fb'), '/')
  // A header takes bytes only: a raw "ą" would throw just the same.
  assert.equal(safeReturnPath('/\u0105'), '/')
  assert.equal(previewExitUrl('/en/trips/alpy'), '/api/draft-preview/exit?to=%2Fen%2Ftrips%2Falpy')
})

test('the preview route goes to a trip or a content page with drafts, nothing else', () => {
  const target = (query: string) => previewTarget(new URLSearchParams(query))
  assert.equal(target('slug=alpy&locale=en'), '/en/trips/alpy')
  assert.equal(target('page=about-page&locale=pl'), '/o-nas')
  assert.equal(target('page=about-page&locale=en'), '/en/about')
  assert.equal(target('page=faq-page'), '/faq')
  assert.equal(target('page=terms-of-service&locale=pl'), null, 'documents have no drafts')
  assert.equal(target('page=__proto__&locale=pl'), null)
  assert.equal(target('page=about-page&slug=alpy&locale=pl'), null)
  assert.equal(target('page=about-page&locale=de'), null)
  assert.equal(target('locale=pl'), null)
  assert.equal(
    pagePreviewUrl('contact-page', 'en'),
    '/api/draft-preview?page=contact-page&locale=en',
  )
})
