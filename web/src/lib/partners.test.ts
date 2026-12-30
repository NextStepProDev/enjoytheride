import assert from 'node:assert/strict'
import test from 'node:test'

import { logoSize, partnersOf, validateLogo, validatePartnerUrl } from '@/lib/partners'
import type { Media } from '@/payload-types'

const logo = { id: 1, url: '/api/media/file/a.png', width: 400, height: 100 } as Media

test('partners: a row needs a name and a logo that is still there; the order is the panel’s', () => {
  const list = partnersOf({
    partners: [
      { id: 'b', name: ' Second ', logo, url: 'https://example.com' },
      { id: 'x', name: 'Deleted file', logo: 7 },
      { id: 'y', name: '  ', logo },
      { id: 'a', name: 'First', logo, url: 'javascript:alert(1)' },
    ],
  })
  assert.deepEqual(
    list.map(({ id, name, url }) => [id, name, url]),
    [
      ['b', 'Second', 'https://example.com/'],
      ['a', 'First', null],
    ],
  )
  assert.deepEqual(partnersOf(null), [])
  assert.deepEqual(partnersOf({ partners: null }), [])
})

test('partners: a row without a logo is not saved', () => {
  assert.equal(validateLogo(12), true)
  assert.match(String(validateLogo(null)), /logo/)
  assert.match(String(validateLogo(undefined)), /logo/)
})

test('partners: an address is optional, but whole', () => {
  assert.equal(validatePartnerUrl(''), true)
  assert.equal(validatePartnerUrl(null), true)
  assert.equal(validatePartnerUrl('https://example.com/pl'), true)
  assert.match(String(validatePartnerUrl('example.com')), /https:/)
  assert.match(String(validatePartnerUrl('javascript:alert(1)')), /https:/)
})

test('partners: logos of any shape cover a similar area and keep their proportions', () => {
  for (const [width, height] of [
    [2400, 400],
    [300, 300],
    [900, 500],
    [40, 30],
    [200, 800],
  ] as const) {
    const size = logoSize({ width, height })
    assert.ok(size.width <= 150 && size.height <= 76, `${width}×${height}: too large`)
    assert.ok(size.width * size.height > 1400, `${width}×${height}: tiny`)
    assert.ok(Math.abs(size.width / size.height / (width / height) - 1) < 0.05, 'out of shape')
  }
  assert.deepEqual(logoSize({ width: null, height: null }), { width: 150, height: 76 })
})
