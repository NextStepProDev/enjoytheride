import { test } from 'node:test'
import assert from 'node:assert/strict'

import { peopleOf } from '@/lib/aboutPeople'
import type { AboutPage, Media } from '@/payload-types'

const text = (words: string) => ({
  root: {
    type: 'root',
    direction: 'ltr' as const,
    format: '' as const,
    indent: 0,
    version: 1,
    children: [
      { type: 'paragraph', version: 1, children: [{ type: 'text', text: words, version: 1 }] },
    ],
  },
})
const photo = { id: 7, url: '/api/media/file/a.jpg' } as Media
const page = (people: NonNullable<AboutPage['people']>) => ({ people }) as AboutPage

test('a person with no English text shows the Polish one, marked as Polish', () => {
  const pl = page([{ id: 'a', name: 'Agata', role: 'Założycielka', bio: text('Opis') }])
  const en = page([{ id: 'a', name: 'Agata', role: null, bio: null }])
  const [person] = peopleOf(en, pl)
  assert.equal(person?.role, 'Założycielka')
  assert.ok(person?.bio, 'the Polish bio is missing')
  assert.equal(person?.roleInPolish, true)
  assert.equal(person?.bioInPolish, true)
})

test('a half translation keeps both: the English role and the Polish bio', () => {
  const pl = page([{ id: 'a', role: 'Założycielka', bio: text('Opis po polsku') }])
  const en = page([{ id: 'a', role: 'Founder', bio: null }])
  const [person] = peopleOf(en, pl)
  assert.equal(person?.role, 'Founder')
  assert.ok(person?.bio, 'the Polish bio was dropped')
  assert.equal(person?.roleInPolish, false)
  assert.equal(person?.bioInPolish, true)
})

test('a translated person stays in English; an empty row is skipped; a second photo alone counts', () => {
  const pl = page([
    { id: 'a', role: 'Założycielka', bio: text('PL') },
    { id: 'b' },
    { id: 'c', secondPhoto: photo },
  ])
  const en = page([
    { id: 'a', role: 'Founder', bio: text('EN') },
    { id: 'b' },
    { id: 'c', secondPhoto: photo },
  ])
  const people = peopleOf(en, pl)
  assert.deepEqual(
    people.map((p) => p.id),
    ['a', 'c'],
    'the empty row shows, or the one with only a second photo vanished',
  )
  assert.equal(people[0]?.role, 'Founder')
  assert.equal(people[0]?.roleInPolish || people[0]?.bioInPolish, false)
})
