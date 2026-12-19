import assert from 'node:assert/strict'
import { test } from 'node:test'

import { alreadyInView, REVEAL_MAX_STEPS, REVEAL_STEP_MS, revealDelay } from '@/lib/reveal'

test('reveal: a row comes in one after another, and a long batch stops waiting', () => {
  assert.deepEqual([0, 1, 2].map(revealDelay), [0, REVEAL_STEP_MS, 2 * REVEAL_STEP_MS])
  const cap = REVEAL_MAX_STEPS * REVEAL_STEP_MS
  assert.equal(revealDelay(REVEAL_MAX_STEPS + 10), cap)
  assert.ok(cap <= 400, `the last of a batch waits ${cap} ms`)
  assert.equal(revealDelay(-1), 0)
})

test('reveal: what is on the first screen is never hidden, what is below is', () => {
  assert.equal(alreadyInView(100, 400, 900), true)
  assert.equal(alreadyInView(-200, 50, 900), true, 'partly above, partly in view')
  assert.equal(alreadyInView(899, 1200, 900), true, 'its top edge in view')
  assert.equal(alreadyInView(900, 1200, 900), false, 'just below the fold')
  assert.equal(alreadyInView(-400, 0, 900), false, 'scrolled past')
})
