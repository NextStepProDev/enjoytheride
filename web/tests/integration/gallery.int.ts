import assert from 'node:assert/strict'

import sharp from 'sharp'

import { cleanup, http, makeTrip, payload, tag, test } from './harness'

/**
 * The enlarged photo (`components/Lightbox.tsx`, from abcwspinania): a state
 * of the ADDRESS, rendered on the server — so everything here is read from
 * the HTML a browser without JavaScript gets. The keys, the swipe and the
 * focus trap are the browser's part (`lib/gallery.ts` is unit-tested).
 */

async function photoFile(name: string) {
  const png = await sharp({
    create: { width: 60, height: 40, channels: 3, background: '#4488cc' },
  })
    .png()
    .toBuffer()
  return { data: png, mimetype: 'image/png', name: `${name}.png`, size: png.length }
}

let batch = 0

/**
 * Three gallery photos, uploaded in order — the page shows the newest first.
 * Every file name is new: Payload renames a repeated one (`…-1.png`).
 */
async function threeGalleryPhotos(): Promise<{ ids: number[]; name: (i: number) => string }> {
  batch += 1
  const name = (i: number) => `${tag}-${batch}-${'abc'[i]}`
  const ids: number[] = []
  for (const i of [0, 1, 2]) {
    const doc = await payload.create({
      collection: 'gallery-photos',
      data: {},
      file: await photoFile(name(i)),
      overrideAccess: true,
    })
    cleanup(() =>
      payload.delete({ collection: 'gallery-photos', id: doc.id, overrideAccess: true }),
    )
    ids.push(doc.id)
  }
  return { ids, name }
}

/**
 * The dialog's HTML, or null when the page has none. React separates
 * adjacent text with `<!-- -->` ("2 z 14" is four pieces); nobody sees it.
 */
function dialogOf(page: string): string | null {
  const html = page.replaceAll('<!-- -->', '')
  const start = html.indexOf('role="dialog"')
  return start === -1 ? null : html.slice(start, html.indexOf('</main>', start))
}

/** The `href` of the dialog's link named `label`, whatever the attributes' order. */
function hrefOf(dialog: string, label: string): string | undefined {
  for (const [tag] of dialog.matchAll(/<a\b[^>]*>/g)) {
    if (tag.includes(`aria-label="${label}"`)) return /href="([^"]*)"/.exec(tag)?.[1]
  }
  return undefined
}

test('gallery: a tile opens the photo on the page, not the bare file', async () => {
  const {
    ids: [a, b, c],
  } = await threeGalleryPhotos()
  const html = await (await http('/galeria')).text()
  const main = html.slice(html.indexOf('<main'), html.indexOf('</main>'))
  for (const id of [a, b, c]) {
    assert.ok(
      main.includes(`href="/galeria?zdjecie=${id}"`),
      `tile ${id} does not open on the page`,
    )
    assert.ok(main.includes(`id="photo-${id}"`), `tile ${id} has no id to return focus to`)
  }
  assert.doesNotMatch(main, /href="\/api\/gallery-photos\/file\//, 'a tile links to the bare file')
  assert.equal(dialogOf(html), null, 'a photo is open with no parameter')
})

test('gallery: ?zdjecie= opens that photo, with its neighbours and the way back', async () => {
  const {
    ids: [a, b, c],
    name,
  } = await threeGalleryPhotos()
  // Newest first: c, b, a — b sits between them.
  const response = await http(`/galeria?zdjecie=${b}`)
  assert.equal(response.status, 200)
  const html = await response.text()
  const dialog = dialogOf(html)
  assert.ok(dialog, 'no enlarged photo')
  assert.match(dialog, /aria-modal="true"/)
  assert.match(dialog, /aria-label="Powiększone zdjęcie"/)
  assert.match(dialog, />2 z \d+</, 'not the second of the list')
  assert.equal(hrefOf(dialog, 'Poprzednie zdjęcie'), `/galeria?zdjecie=${c}`)
  assert.equal(hrefOf(dialog, 'Następne zdjęcie'), `/galeria?zdjecie=${a}`)
  assert.equal(hrefOf(dialog, 'Zamknij zdjęcie'), '/galeria')
  // The ORIGINAL, through the optimiser — not the tile's medium.
  assert.ok(dialog.includes(`${name(1)}.png`), 'not the opened photo')
  // One page to a search engine, whatever the parameter.
  assert.match(html, /<link rel="canonical" href="[^"?]*\/galeria"/)
})

test('gallery: a photo no longer there, or a bad parameter, opens nothing', async () => {
  await threeGalleryPhotos()
  for (const query of ['zdjecie=999999999', 'zdjecie=abc', 'zdjecie=1&zdjecie=2', 'photo=1']) {
    const response = await http(`/galeria?${query}`)
    assert.equal(response.status, 200, query)
    assert.equal(dialogOf(await response.text()), null, `${query}: an enlargement opened`)
  }
})

test('gallery: in English the parameter and the controls are English', async () => {
  const {
    ids: [, b],
  } = await threeGalleryPhotos()
  const html = await (await http(`/en/gallery?photo=${b}`)).text()
  const dialog = dialogOf(html)
  assert.ok(dialog, 'no enlarged photo in English')
  assert.match(dialog, />2 of \d+</)
  assert.equal(hrefOf(dialog, 'Close photo'), '/en/gallery')
  assert.match(hrefOf(dialog, 'Next photo') ?? '', /^\/en\/gallery\?photo=\d+$/)
  // The Polish word opens nothing on the English page.
  assert.equal(dialogOf(await (await http(`/en/gallery?zdjecie=${b}`)).text()), null)
})

test("gallery: a trip's photos open on the trip's page", async () => {
  const ids: number[] = []
  for (const name of ['t1', 't2']) {
    const photo = await payload.create({
      collection: 'media',
      data: {},
      file: await photoFile(`${tag}-${name}`),
      overrideAccess: true,
    })
    cleanup(() => payload.delete({ collection: 'media', id: photo.id, overrideAccess: true }))
    ids.push(photo.id)
  }
  const trip = await makeTrip(true)
  await payload.update({
    collection: 'trips',
    id: trip.id,
    locale: 'pl',
    data: { gallery: ids },
    overrideAccess: true,
  })
  const path = `/wyjazdy/${trip.slug}`
  const page = await (await http(path)).text()
  assert.ok(page.includes(`href="${path}?zdjecie=${ids[0]}"`), 'a trip photo links elsewhere')
  const dialog = dialogOf(await (await http(`${path}?zdjecie=${ids[1]}`)).text())
  assert.ok(dialog, 'no enlarged photo on the trip page')
  assert.match(dialog, />2 z 2</)
  assert.equal(hrefOf(dialog, 'Zamknij zdjęcie'), path)
})
