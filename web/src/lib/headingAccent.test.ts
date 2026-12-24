import assert from 'node:assert/strict'
import { test } from 'node:test'

import { validateHeadingAccent } from '@/lib/headingAccent'

test('the coloured ending of the heading: up to three words, or none', () => {
  for (const fine of [
    undefined,
    null,
    '',
    '  ',
    'gdzie słońce',
    ' the sun  is ',
    '— na dwóch kółkach!',
  ])
    assert.equal(validateHeadingAccent(fine), true, String(fine))
  assert.match(String(validateHeadingAccent('po których chce się wracać.')), /najwyżej 3 słowa/)
  assert.match(String(validateHeadingAccent('x'.repeat(81))), /80 znaków/)
})
