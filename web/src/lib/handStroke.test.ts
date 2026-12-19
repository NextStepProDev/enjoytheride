import assert from 'node:assert/strict'
import { test } from 'node:test'

import { handLine, seedOf } from '@/lib/handStroke'

const HEADINGS = ['Najczęściej zadawane pytania', 'Galeria', 'Kontakt', 'O nas', 'Cześć, tu Agata']

test('hand line: the same heading always draws the same line', () => {
  assert.equal(handLine('Galeria', 400, 16), handLine('Galeria', 400, 16))
  assert.equal(seedOf('Galeria'), seedOf('Galeria'))
})

test('hand line: every heading draws its own line', () => {
  const lines = HEADINGS.map((text) => handLine(text, 600, 16))
  assert.equal(new Set(lines).size, lines.length)
})

test('hand line: ONE unbroken smooth line, across the width and back, the passes close', () => {
  for (const text of [...HEADINGS, '', 'a', 'Zażółć gęślą jaźń 🚴']) {
    for (const [width, height] of [
      [600, 7],
      [180, 5],
      [1100, 9],
    ] as const) {
      const d = handLine(text, width, height)
      // One move = the pen never lifted; curves only = smooth, like the logo.
      assert.match(d, /^M[\d. ]+( C[\d. ]+)+$/, `${text}: ${d}`)
      const numbers = d.match(/[\d.]+/g)!.map(Number)
      const xs = numbers.filter((_, i) => i % 2 === 0)
      const ys = numbers.filter((_, i) => i % 2 === 1)
      assert.ok(Math.min(...xs) >= 0 && Math.max(...xs) <= width, `${text}: x out of the box`)
      assert.ok(Math.min(...ys) >= 0 && Math.max(...ys) <= height, `${text}: y out of the box`)
      // The full length: the heading's width.
      assert.ok(Math.min(...xs) <= 1 && Math.max(...xs) >= width - 1, `${text}: not full length`)
      // The points the curve passes through: it turns back at least once…
      const ends = [...d.matchAll(/C(?:[\d.]+ ){4}([\d.]+) ([\d.]+)/g)].map((m) => Number(m[1]))
      assert.ok(
        ends.some((x, i) => i > 0 && x < ends[i - 1]!),
        `${text}: never turns back`,
      )
      // …and every pass lies almost over the first: a line on a line.
      assert.ok(Math.max(...ys) - Math.min(...ys) <= 5, `${text}: passes too far apart`)
    }
  }
})
