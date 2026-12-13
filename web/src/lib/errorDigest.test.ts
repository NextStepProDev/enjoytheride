import assert from 'node:assert/strict'
import { test } from 'node:test'

import { errorDigest } from '@/lib/errorDigest'

test('the digest of a server error is read', () => {
  const error = Object.assign(new Error('hidden'), { digest: '1234567' })
  assert.equal(errorDigest(error), '1234567')
})

test('anything else thrown has no digest, and nothing breaks', () => {
  // A Client Component may throw any value as is (Next 16 docs, error.js).
  for (const thrown of [new Error('x'), 'text', null, undefined, 42, { digest: 7 }]) {
    assert.equal(errorDigest(thrown), undefined)
  }
})
