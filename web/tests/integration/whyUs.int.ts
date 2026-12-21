import assert from 'node:assert/strict'

import sharp from 'sharp'

import { cleanup, dropVersionsSince, http, makeAdmin, payload, tag, test } from './harness'

/**
 * "Dlaczego z nami?" (20.12.2026): each reason a band, light blue and white in
 * turn, the photo and the text taking turns among the rows WITH a photo,
 * points of a list from "- " lines. The page is ISR, so its HTML is read
 * through the panel's preview; a draft save writes only a version, so the
 * published page is never touched.
 */

const BYPASS = '__prerender_bypass'

async function makePhoto(name: string) {
  const data = await sharp({
    create: { width: 1200, height: 800, channels: 3, background: { r: 90, g: 120, b: 140 } },
  })
    .jpeg()
    .toBuffer()
  const media = await payload.create({
    collection: 'media',
    data: { alt: `${name} ${tag}` },
    file: { data, mimetype: 'image/jpeg', name: `${tag}-why-${name}.jpg`, size: data.length },
    overrideAccess: true,
  })
  cleanup(() => payload.delete({ collection: 'media', id: media.id, overrideAccess: true }))
  return media.id
}

async function preview(reasons: { title: string; description: string; image: number | null }[]) {
  const started = new Date().toISOString()
  dropVersionsSince('why-us-page', started)
  const admin = await makeAdmin()
  await payload.updateGlobal({
    slug: 'why-us-page',
    locale: 'pl',
    data: { reasons },
    draft: true,
    overrideAccess: true,
  })
  const start = await http('/api/draft-preview?page=why-us-page&locale=pl', {
    headers: { cookie: `payload-token=${admin.token}` },
  })
  assert.equal(start.status, 307)
  const bypass = start.headers
    .getSetCookie()
    .map((line) => line.split(';')[0]!)
    .find((pair) => pair.startsWith(`${BYPASS}=`) && pair.length > BYPASS.length + 1)
  assert.ok(bypass, 'no draft-mode cookie')
  return (
    await http('/dlaczego-z-nami', {
      headers: { cookie: `${bypass}; payload-token=${admin.token}` },
    })
  ).text()
}

test('why us: bands in turn, photos take turns among the rows that have one, "- " lines a list', async () => {
  const [one, two, three] = [await makePhoto('a'), await makePhoto('b'), await makePhoto('c')]
  const html = await preview([
    { title: `Pierwszy ${tag}`, description: 'Akapit.\n- punkt A\n- punkt B', image: one },
    { title: `Drugi ${tag}`, description: 'Tekst drugi.', image: two },
    { title: `Bez zdjęcia ${tag}`, description: 'Tylko tekst.', image: null },
    { title: `Czwarty ${tag}`, description: 'Tekst czwarty.', image: three },
  ])
  // The rows in order, each from its <li> to the next one's — within <main>:
  // after it Next appends the page's data, the whole tree again, which gave
  // the last row every class of the others.
  const main = html.slice(0, html.indexOf('</main>'))
  const rows = main.split(/<li [^>]*class="band /).slice(1)
  assert.equal(rows.length, 4, 'a row per reason')
  const side = (row: string) =>
    !row.includes('<img') ? 'none' : row.includes('lg:order-2') ? 'right' : 'left'
  // The reason without a photo does not break the zigzag: left, right, -, left.
  assert.deepEqual(rows.map(side), ['left', 'right', 'none', 'left'])
  // Bands across the screen, light blue and white in turn — whatever the photos.
  assert.deepEqual(
    rows.map((row) => /^[^"]*\bband-(surface|white)\b/.exec(row)?.[1]),
    ['surface', 'white', 'surface', 'white'],
  )
  // Every photo seated the same way (`.photo-lift`, 21.12.2026), 4:3 in every row.
  for (const row of rows.filter((r) => r.includes('<img'))) {
    assert.match(row, /class="photo-lift relative aspect-\[4\/3\]"/, 'a photo not seated')
  }
  // No numbers over the reasons (dropped 20.12.2026), and the "- " lines are
  // points of a list.
  assert.ok(!main.includes('why-number'), 'the reasons are numbered')
  assert.match(rows[0]!, /<ul[^>]*>\s*<li[^>]*>[\s\S]*?punkt A[\s\S]*?punkt B/, 'no list')
  assert.ok(!rows[0]!.includes('- punkt'), 'the dash stayed in the text')
  assert.equal((html.match(/<h1[\s>]/g) ?? []).length, 1, 'exactly one <h1> (rule 10)')
  // No animation on this page (decided 20.12.2026): a fade-in read as the
  // photo turning pale, then normal — everything is simply there.
  assert.ok(!main.includes('data-reveal'), 'the page fades or slides something in')
  // The page ends with a way to the trips.
  assert.match(
    main,
    /<a[^>]*href="\/wyjazdy"[^>]*>Zobacz wyjazdy<\/a>/,
    'no way to the trips at the end',
  )
})
