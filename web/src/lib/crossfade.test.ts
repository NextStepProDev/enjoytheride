import assert from 'node:assert/strict'
import { test } from 'node:test'

import { nextLayers, type Layer } from '@/lib/crossfade'

const shown = (src: string): Layer => ({ src, loaded: true })
const loading = (src: string): Layer => ({ src, loaded: false })

test('crossfade: the picture showing stays under the new one until it loads', () => {
  assert.deepEqual(nextLayers([shown('a')], 'b'), [shown('a'), loading('b')])
})

test('crossfade: paging on before the next one loaded skips it, keeps what shows', () => {
  assert.deepEqual(nextLayers([shown('a'), loading('b')], 'c'), [shown('a'), loading('c')])
})

test('crossfade: back to a picture still on screen — it simply stays, no second copy', () => {
  // a → b, and back to a before b came in: a is the one showing.
  const layers = nextLayers([shown('a'), loading('b')], 'a')
  assert.deepEqual(layers, [shown('a')])
  // React keys are the files: never two layers of one.
  for (const all of [
    [shown('a'), shown('b')],
    [shown('b'), loading('a')],
  ]) {
    const srcs = nextLayers(all, 'a').map((layer) => layer.src)
    assert.equal(new Set(srcs).size, srcs.length, JSON.stringify(srcs))
  }
})
