import test from 'node:test'
import assert from 'node:assert/strict'

import {
  contactIsEmpty,
  filledRows,
  focalPosition,
  hasRichText,
  hasText,
  textLines,
  webUrl,
} from '@/lib/pageContent'

const paragraph = (text: string) => ({
  root: {
    type: 'root',
    children: [{ type: 'paragraph', children: text ? [{ type: 'text', text }] : [] }],
  },
})

test('a cleared editor is not content', () => {
  assert.equal(hasRichText(paragraph('')), false)
  assert.equal(hasRichText(paragraph('   ')), false)
  assert.equal(hasRichText(null), false)
  assert.equal(hasRichText(undefined), false)
  assert.equal(hasRichText({}), false)
})

test('text, or an image with no text, is content', () => {
  assert.equal(hasRichText(paragraph('Jedziemy w Dolomity.')), true)
  assert.equal(
    hasRichText({ root: { type: 'root', children: [{ type: 'upload', value: 1 }] } }),
    true,
  )
})

test('plain text must have more than whitespace', () => {
  assert.equal(hasText('Pytanie?'), true)
  assert.equal(hasText('  '), false)
  assert.equal(hasText(null), false)
})

test('a row not yet translated is left out', () => {
  const rows = [
    { question: 'Czy trzeba mieć własny rower?', answer: paragraph('Nie, wypożyczamy.') },
    { question: null, answer: paragraph('') },
    { question: 'Only the question so far', answer: paragraph('') },
  ]
  assert.deepEqual(filledRows(rows, ['question', 'answer']), [rows[0]])
  assert.deepEqual(filledRows(null, ['question']), [])
})

test('a profile link is used only when it is a web address', () => {
  assert.equal(webUrl('https://instagram.com/enjoytheride'), 'https://instagram.com/enjoytheride')
  assert.equal(webUrl('  https://facebook.com/x '), 'https://facebook.com/x')
  assert.equal(webUrl('instagram.com/enjoytheride'), null)
  assert.equal(webUrl('javascript:alert(1)'), null)
  assert.equal(webUrl(''), null)
  assert.equal(webUrl(null), null)
})

test('the contact page is empty only when it has no text, no details and no profile', () => {
  const none = { email: null, phone: null, instagram: null, facebook: null }
  assert.equal(contactIsEmpty(null, none), true)
  assert.equal(contactIsEmpty(paragraph(''), { ...none, facebook: 'javascript:alert(1)' }), true)
  assert.equal(contactIsEmpty(paragraph('Napisz do nas.'), none), false)
  assert.equal(contactIsEmpty(null, { ...none, email: 'a@b.pl' }), false)
  assert.equal(contactIsEmpty(null, { ...none, instagram: 'https://instagram.com/x' }), false)
})

test('a cropped photo is positioned on its focal point, the centre by default', () => {
  assert.equal(focalPosition({ focalX: 30, focalY: 72 }), '30% 72%')
  assert.equal(focalPosition({}), '50% 50%')
  assert.equal(focalPosition({ focalX: null, focalY: 140 }), '50% 100%')
})

test('a one-item-per-line field becomes a list without blanks or pasted bullets', () => {
  assert.deepEqual(textLines('7 noclegów\n\n  - Śniadania \r\n• Bus techniczny\n–  Koszulka'), [
    '7 noclegów',
    'Śniadania',
    'Bus techniczny',
    'Koszulka',
  ])
  assert.deepEqual(textLines('   \n '), [])
  assert.deepEqual(textLines(null), [])
  // A hyphen inside an item stays.
  assert.deepEqual(textLines('Transfer Wenecja-Corvara'), ['Transfer Wenecja-Corvara'])
})
