import assert from 'node:assert/strict'
import { test } from 'node:test'

import type { DifficultyScale } from '@/payload-types'

import { difficultyOf, difficultySteps, hasLegend } from './difficulty'

test('a trip’s step: 1 to 5, anything else is none', () => {
  for (const level of [1, 2, 3, 4, 5]) assert.equal(difficultyOf({ difficulty: level }), level)
  for (const none of [undefined, null, 0, 6, 2.5]) {
    assert.equal(difficultyOf({ difficulty: none }), null, String(none))
  }
})

test('the steps: always five, in order; what is not written is null, never blank', () => {
  const steps = difficultySteps({
    id: 1,
    level1: { name: ' Łatwy ', description: '  ' },
    level3: { description: 'Podjazdy codziennie.' },
  } as DifficultyScale)
  assert.deepEqual(steps, [
    { level: 1, name: 'Łatwy', description: null },
    { level: 2, name: null, description: null },
    { level: 3, name: null, description: 'Podjazdy codziennie.' },
    { level: 4, name: null, description: null },
    { level: 5, name: null, description: null },
  ])
  assert.equal(difficultySteps(null).length, 5)
})

test('no legend without a single word in this language', () => {
  assert.equal(hasLegend(difficultySteps(null)), false)
  assert.equal(
    hasLegend(difficultySteps({ id: 1, level4: { name: 'Hard' } } as DifficultyScale)),
    true,
  )
})
