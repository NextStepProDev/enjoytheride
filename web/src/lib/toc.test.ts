import assert from 'node:assert/strict'
import { test } from 'node:test'

import { createElement } from 'react'

import { headingId, richTextToc, tocEntries, withHeadingId } from '@/lib/toc'

test('toc: an id is the heading’s words — no number, no Polish letters', () => {
  assert.equal(
    headingId('3. Jakie dane przetwarzamy, w jakim celu'),
    'jakie-dane-przetwarzamy-w-jakim-celu',
  )
  assert.equal(headingId('8. Twoje prawa'), 'twoje-prawa')
  assert.equal(headingId('Zażółć gęślą jaźń — ŁÓDŹ'), 'zazolc-gesla-jazn-lodz')
  assert.equal(headingId('12. Changes to this policy'), 'changes-to-this-policy')
  assert.equal(headingId('§ 4. 1.2 Odstąpienie'), 'odstapienie')
  assert.equal(headingId('***'), 'sekcja')
  assert.ok(headingId('a '.repeat(80)).length <= 60)
  assert.ok(!headingId('a '.repeat(80)).endsWith('-'))
})

test('toc: equal headings get unique ids; empty ones are skipped', () => {
  assert.deepEqual(
    tocEntries(['1. Opłaty', '  ', '2. Opłaty', 'Inne']).map((e) => e.id),
    ['oplaty', 'oplaty-2', 'inne'],
  )
})

test('toc: the panel’s text — top-level h2 only, found again by identity', () => {
  const h2 = {
    type: 'heading',
    tag: 'h2',
    children: [
      { type: 'text', text: '1. Zgłoszenie ' },
      { type: 'text', text: 'udziału' },
    ],
  }
  const h3 = { type: 'heading', tag: 'h3', children: [{ type: 'text', text: 'Szczegóły' }] }
  const empty = { type: 'heading', tag: 'h2', children: [] }
  const again = {
    type: 'heading',
    tag: 'h2',
    children: [{ type: 'text', text: '2. Zgłoszenie udziału' }],
  }
  const data = { root: { children: [h2, { type: 'paragraph', children: [] }, h3, empty, again] } }
  const { entries, ids } = richTextToc(data)
  assert.deepEqual(entries, [
    { id: 'zgloszenie-udzialu', label: '1. Zgłoszenie udziału' },
    { id: 'zgloszenie-udzialu-2', label: '2. Zgłoszenie udziału' },
  ])
  assert.equal(ids.get(h2), 'zgloszenie-udzialu')
  assert.equal(ids.get(again), 'zgloszenie-udzialu-2')
  assert.equal(ids.get(h3), undefined)
  assert.deepEqual(richTextToc(null).entries, [])
})

test('toc: the rendered heading gets its id; other elements stay as they are', () => {
  const node = { type: 'heading', tag: 'h2' }
  const ids = new Map<object, string>([[node, 'oplaty']])
  const heading = createElement('h2', { className: 'x' }, 'Opłaty')
  const out = withHeadingId(heading, node, ids) as ReturnType<typeof createElement>
  assert.equal((out.props as { id?: string }).id, 'oplaty')
  assert.equal((out.props as { className?: string }).className, 'x')
  // Another heading (not in the map) and a non-element pass through untouched.
  assert.equal(withHeadingId(heading, { type: 'heading', tag: 'h2' }, ids), heading)
  assert.equal(withHeadingId('text', node, ids), 'text')
})

test('toc: a heading whose own words end in the suffix does not take a used id', () => {
  const ids = tocEntries(['Opłaty', 'Opłaty', 'Opłaty 2', 'Opłaty']).map((e) => e.id)
  assert.equal(new Set(ids).size, ids.length, ids.join(', '))
})
