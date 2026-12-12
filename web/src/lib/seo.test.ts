import test from 'node:test'
import assert from 'node:assert/strict'

import { alternates } from '@/lib/seo'

test('each language points at itself as canonical and lists both, with x-default', () => {
  const paths = { pl: '/wyjazdy', en: '/trips' }
  assert.deepEqual(alternates('pl', paths), {
    canonical: '/wyjazdy',
    languages: { pl: '/wyjazdy', en: '/en/trips', 'x-default': '/wyjazdy' },
  })
  assert.equal(alternates('en', paths).canonical, '/en/trips')
})
