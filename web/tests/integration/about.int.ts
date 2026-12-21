import assert from 'node:assert/strict'

import sharp from 'sharp'

import { cleanup, dropVersionsSince, http, makeAdmin, payload, tag, test } from './harness'

/**
 * "O nas" as PEOPLE (21.12.2026): each a band, light blue and white in turn;
 * two photos stand turned and overlapping (`components/TiltedPhotos.tsx`),
 * one is seated alone; a person with no English text shows in Polish on the
 * English page. Asserted through the panel's preview — the public page is ISR.
 */

const SLUG = 'about-page'
const BYPASS = '__prerender_bypass'

async function makePhoto(name: string) {
  const data = await sharp({
    create: { width: 1200, height: 800, channels: 3, background: { r: 120, g: 110, b: 90 } },
  })
    .jpeg()
    .toBuffer()
  const media = await payload.create({
    collection: 'media',
    data: { alt: `${name} ${tag}` },
    file: { data, mimetype: 'image/jpeg', name: `${tag}-${name}.jpg`, size: data.length },
    overrideAccess: true,
  })
  cleanup(() => payload.delete({ collection: 'media', id: media.id, overrideAccess: true }))
  return media
}

/** One paragraph in the editor's own shape (Lexical JSON). */
const paragraphOf = (words: string) => ({
  root: {
    type: 'root',
    direction: 'ltr' as const,
    format: '' as const,
    indent: 0,
    version: 1,
    children: [
      {
        type: 'paragraph',
        version: 1,
        children: [{ type: 'text', text: words, format: 0, version: 1 }],
      },
    ],
  },
})

type PersonDraft = {
  name?: string
  role?: string
  bio?: string
  photo?: number | null
  secondPhoto?: number | null
}

/**
 * Saves a DRAFT with these people (Polish texts); the published row is never
 * touched (rule 38), so the cleanup only drops the versions. No "restore by
 * publishing": a publish would take the latest version — this test's draft.
 */
async function draftPeople(people: PersonDraft[]) {
  const started = new Date().toISOString()
  dropVersionsSince(SLUG, started)
  await payload.updateGlobal({
    slug: SLUG,
    locale: 'pl',
    data: {
      intro: `Wstęp ${tag}`,
      people: people.map((person) => ({
        name: person.name ?? null,
        role: person.role ?? null,
        bio: person.bio ? paragraphOf(person.bio) : null,
        photo: person.photo ?? null,
        secondPhoto: person.secondPhoto ?? null,
      })),
    },
    draft: true,
    overrideAccess: true,
  })
}

async function previewHtml(lang: 'pl' | 'en' = 'pl'): Promise<string> {
  const admin = await makeAdmin()
  const start = await http(`/api/draft-preview?page=${SLUG}&locale=${lang}`, {
    headers: { cookie: `payload-token=${admin.token}` },
  })
  const bypass = start.headers
    .getSetCookie()
    .map((line) => line.split(';')[0]!)
    .find((pair) => pair.startsWith(`${BYPASS}=`) && pair.length > BYPASS.length + 1)
  assert.ok(bypass, 'no draft-mode cookie')
  const html = await (
    await http(lang === 'pl' ? '/o-nas' : '/en/about', {
      headers: { cookie: `${bypass}; payload-token=${admin.token}` },
    })
  ).text()
  // Only the page itself: after </main> Next repeats the whole tree in its data.
  return html.slice(0, html.indexOf('</main>'))
}

/** The people's bands, each from its <li> to the next one's. */

test('about: people as bands in turn; two photos turned, one seated alone', async () => {
  const [a, b, c] = [
    await makePhoto('krajobraz'),
    await makePhoto('rower'),
    await makePhoto('portret'),
  ]
  await draftPeople([
    {
      name: `Agata ${tag}`,
      role: 'Założycielka',
      bio: 'Pierwsza osoba.',
      photo: a.id,
      secondPhoto: b.id,
    },
    { name: `Druga ${tag}`, role: 'Przewodnik', bio: 'Druga osoba.', photo: c.id },
    { name: `Trzecia ${tag}`, bio: 'Bez zdjęcia.' },
  ])
  const html = await previewHtml()
  const rows = html.split(/<li[^>]*data-person/).slice(1)
  assert.equal(rows.length, 3, 'a band per person')
  assert.deepEqual(
    rows.map((row) => /^[^>]*\bband-(surface|white)\b/.exec(row)?.[1]),
    ['surface', 'white', 'surface'],
    'bands light blue and white in turn',
  )
  // The first: two photos turned, the name, the role.
  assert.ok(rows[0]!.includes('data-tilted-photos'), 'two photos are not turned')
  assert.ok(rows[0]!.includes(`alt="krajobraz ${tag}"`) && rows[0]!.includes(`alt="rower ${tag}"`))
  assert.match(rows[0]!, new RegExp(`<h2[^>]*>Agata ${tag}</h2>`))
  assert.ok(rows[0]!.includes('Założycielka'), 'no role')
  // The second: one photo, seated, on the other side; not turned.
  assert.ok(!rows[1]!.includes('data-tilted-photos'), 'one photo was turned')
  assert.ok(rows[1]!.includes('photo-lift'), 'one photo not seated')
  assert.ok(rows[1]!.includes(`alt="portret ${tag}"`))
  assert.ok(rows[1]!.includes('md:order-2'), 'the second photo is not on the other side')
  // The third: text only.
  assert.ok(!rows[2]!.includes('<img'), 'a photo from nowhere')
  assert.ok(rows[2]!.includes('Bez zdjęcia.'))
  assert.equal((html.match(/<h1[\s>]/g) ?? []).length, 1, 'exactly one <h1> (rule 10)')
})

test('about: a person with no English text shows in Polish on the English page', async () => {
  await draftPeople([
    { name: `Agata ${tag}`, role: 'Założycielka', bio: `Tylko po polsku ${tag}.` },
  ])
  const html = await previewHtml('en')
  assert.ok(
    !html.includes('being prepared') && html.includes(`Tylko po polsku ${tag}.`),
    'the person vanished in English',
  )
  // Marked as Polish, for screen readers and translators — the role and the bio.
  assert.match(html, /<p[^>]*lang="pl"[^>]*>Założycielka<\/p>/, 'the role is not marked as Polish')
  assert.match(
    html,
    new RegExp(`<div[^>]*lang="pl"[^>]*>[\\s\\S]*?Tylko po polsku ${tag}`),
    'the bio is not marked',
  )
})
