import assert from 'node:assert/strict'
import { test } from 'node:test'

import { csvCell, csvPhone, toCsv } from './csv'

test('csv: a formula typed into the form is never run by Excel', () => {
  assert.equal(csvCell('=HYPERLINK("http://x","y")'), `"'=HYPERLINK(""http://x"",""y"")"`)
  for (const start of ['+', '-', '@', '\t', '\r']) {
    assert.ok(csvCell(`${start}1`).replace(/^"/, '').startsWith(`'${start}`), start)
  }
  assert.equal(csvCell('Żaneta'), 'Żaneta')
  assert.equal(csvCell(null), '')
})

test('csv: semicolons, quotes and new lines stay inside their cell', () => {
  assert.equal(csvCell('a;b'), '"a;b"')
  assert.equal(csvCell('say "hi"'), '"say ""hi"""')
  assert.equal(csvCell('line\nnext'), '"line\nnext"')
})

test('csv: a phone keeps its plus and spaces; anything odd is a plain cell', () => {
  assert.equal(csvPhone('+48 600 100 200'), '="+48 600 100 200"')
  assert.equal(csvPhone('600-100-200'), '="600-100-200"')
  assert.equal(csvPhone('+48"&HYPERLINK("x")&"'), `"'+48""&HYPERLINK(""x"")&"""`)
  assert.equal(csvPhone(''), '')
  assert.equal(csvPhone(null), '')
})

test('csv: the file has the byte-order mark, semicolons and CRLF', () => {
  assert.equal(
    toCsv([
      ['a', 'b'],
      ['c', 'd'],
    ]),
    '\uFEFFa;b\r\nc;d\r\n',
  )
})
