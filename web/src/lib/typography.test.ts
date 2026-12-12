import test from 'node:test'
import assert from 'node:assert/strict'

import { fixOrphans, fixTextNode } from '@/lib/typography'

const N = '\u00A0'

test('one-letter words get a no-break space after them', () => {
  assert.equal(fixOrphans('Obozy i wyjazdy'), `Obozy i${N}wyjazdy`)
  assert.equal(fixOrphans('Szkoła w Krakowie'), `Szkoła w${N}Krakowie`)
  for (const letter of ['a', 'i', 'o', 'u', 'w', 'z', 'A', 'I', 'O', 'U', 'W', 'Z']) {
    assert.equal(fixOrphans(`x ${letter} y`), `x ${letter}${N}y`)
  }
})

test('a run of one-letter words is glued all the way to the next word', () => {
  assert.equal(fixOrphans('sprzęt i w górach'), `sprzęt i${N}w${N}górach`)
})

test('the start of the string, brackets and quotes count as a word start', () => {
  assert.equal(fixOrphans('W górach'), `W${N}górach`)
  assert.equal(fixOrphans('(z instruktorem)'), `(z${N}instruktorem)`)
  assert.equal(fixOrphans('„a nie, jest”'), `„a${N}nie, jest”`)
})

test('a trailing space before the next element is fixed too', () => {
  assert.equal(fixOrphans('Obozy i '), `Obozy i${N}`)
})

test('several whitespace characters collapse into one no-break space', () => {
  assert.equal(fixOrphans('i\n   w domu'), `i${N}w${N}domu`)
})

test('letters inside or at the end of a word are left alone', () => {
  for (const text of [
    'pizza',
    'PZA',
    'ul. 1 Maja',
    'e-mail',
    'Libiąż',
    'cena x zł',
    'ąi',
    'koniec i',
  ]) {
    assert.equal(fixOrphans(text), text)
  }
})

test('an existing no-break space before the letter still counts as a word start', () => {
  assert.equal(fixOrphans(`i${N}w domu`), `i${N}w${N}domu`)
})

test('the glue is U+00A0 itself, not whatever character the source happens to hold', () => {
  assert.equal(fixOrphans('i w').codePointAt(1), 0xa0)
})

test('a rich text node is fixed, unless it is formatted as code', () => {
  const BOLD = 1
  const CODE = 1 << 4
  assert.equal(fixTextNode({ text: 'i w', format: BOLD }).text, `i${N}w`)
  const code = { text: 'a b', format: CODE | BOLD }
  assert.equal(fixTextNode(code), code)
})
