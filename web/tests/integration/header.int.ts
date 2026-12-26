import assert from 'node:assert/strict'

import { cleanup, http, makeTrip, payload, tag, test } from './harness'

/**
 * The header (`SiteHeader`, `HeaderNav`): "Zapisz się", the logo, the flags and the
 * networks' icons. Read on `/kontakt`, which is rendered on every request: most
 * other pages come from a cache made before the test.
 */

const DAY = 86_400_000
const inDays = (from: number, to: number) => ({
  startDate: new Date(Date.now() + from * DAY).toISOString(),
  endDate: new Date(Date.now() + to * DAY).toISOString(),
})
const page = async (path: string) => {
  const html = (await (await http(path)).text()).replaceAll('<!-- -->', '')
  return {
    html,
    header: html.slice(html.indexOf('<header'), html.indexOf('</header>')),
    main: html.slice(html.indexOf('<main'), html.indexOf('</main>')),
  }
}
/** Where the links that say `label` lead, in order. */
const linksSaying = (html: string, label: string) =>
  [...html.matchAll(/<a ([^>]*)>([^<]*)<\/a>/g)]
    .filter((link) => link[2]!.trim() === label)
    .map((link) => /href="([^"]*)"/.exec(link[1]!)?.[1])

test('header: "Zapisz się" leads to the list, on a bookable trip to its form', async () => {
  const [open, past] = [await makeTrip(true, inDays(20, 27)), await makeTrip(true, inDays(-9, -2))]
  assert.deepEqual(linksSaying((await page('/kontakt')).header, 'Zapisz się'), ['/wyjazdy'])
  assert.deepEqual(linksSaying((await page('/en/contact')).header, 'Book now'), ['/en/trips'])

  const trip = await page(`/wyjazdy/${open.slug}`)
  assert.deepEqual(linksSaying(trip.header, 'Zapisz się'), [
    '/wyjazdy',
    `/wyjazdy/${open.slug}/zapis`,
  ])
  // The page's own mark shows the second link instead of the first (`globals.css`).
  assert.match(trip.main, /^<main[^>]*data-bookable=""/)
  const finished = await page(`/wyjazdy/${past.slug}`)
  assert.doesNotMatch(finished.main, /data-bookable/, 'a finished trip has no form')

  // Gone on the list, where it would do nothing, and on a form, which it would lose.
  for (const path of ['/wyjazdy', `/wyjazdy/${open.slug}/zapis`]) {
    assert.deepEqual(linksSaying((await page(path)).header, 'Zapisz się'), [], path)
  }
})

test('header: one "Zapisz się" at a time — the trip page’s mark picks it, with no script', async () => {
  const trip = await makeTrip(true, inDays(20, 27))
  const { html, header } = await page(`/wyjazdy/${trip.slug}`)
  const classes = [...header.matchAll(/<a class="([^"]*)"[^>]*>Zapisz się<\/a>/g)].map((a) =>
    a[1]!.split(' '),
  )
  assert.equal(classes.length, 2)
  assert.ok(classes[0]!.includes('on-bookable:hidden'), 'the list, hidden on a bookable trip')
  assert.ok(classes[1]!.includes('not-on-bookable:hidden'), 'the form, hidden anywhere else')
  // Both rules must ask for the attribute this page has: renamed on one side only,
  // the bar would show two buttons, or none.
  const sheets = [...html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map((l) => l[1]!)
  const files = await Promise.all(sheets.map((path) => http(path)))
  assert.ok(files.length > 0 && files.every((file) => file.ok), 'the server has no stylesheets')
  const css = (await Promise.all(files.map((file) => file.text()))).join('')
  for (const name of ['on-bookable', 'not-on-bookable']) {
    // The whole rule: the mark stands before the class in one, after it in the other.
    const rule = css.match(new RegExp(`[^{}]*\\.${name}\\\\:hidden[^{}]*\\{[^}]*\\}`))?.[0] ?? ''
    assert.match(rule, /:has\(\[data-bookable\]\)/, name)
    assert.match(rule, /display:\s*none/, name)
  }
})

test('header: the logo as drawn on light pages, the white one on the photo', async () => {
  // In the header itself: the footer has the white one too.
  const { header } = await page('/kontakt')
  const logo = (file: string) =>
    new RegExp(`<img alt="Enjoy the Ride"[^>]*class="([^"]*)"[^>]*src="/logo/${file}"`).exec(header)
  assert.ok(logo('original-color.svg')?.[1]?.split(' ').includes('on-photo:hidden'))
  assert.ok(logo('original-white.svg')?.[1]?.split(' ').includes('not-on-photo:hidden'))
})

test('header: the flag of the other language, named for screen readers', async () => {
  const [pl, en] = [await page('/kontakt'), await page('/en/contact')]
  assert.match(pl.header, /<a [^>]*aria-label="English"[^>]*href="\/en\/contact"/)
  assert.match(pl.header, /src="\/images\/flag-gb\.svg"/)
  assert.match(en.header, /<a [^>]*aria-label="Polski"[^>]*href="\/kontakt"/)
  assert.match(en.header, /src="\/images\/flag-pl\.svg"/)
  for (const flag of ['gb', 'pl']) {
    const file = await http(`/images/flag-${flag}.svg`)
    assert.equal(file.status, 200)
    assert.match(file.headers.get('cache-control') ?? '', /max-age=604800/)
  }
})

test('header: a network’s icon only once its link is in the panel, in a new tab', async () => {
  const before = await payload.findGlobal({ slug: 'site-config', depth: 0 })
  const set = (data: { instagram?: string | null; facebook?: string | null }) =>
    payload.updateGlobal({ slug: 'site-config', data, overrideAccess: true })
  cleanup(async () => {
    await set({ instagram: before.instagram ?? null, facebook: before.facebook ?? null })
  })
  await set({ instagram: `https://www.instagram.com/${tag}/`, facebook: null })
  const one = (await page('/kontakt')).header
  assert.match(
    one,
    new RegExp(
      `<a href="https://www.instagram.com/${tag}/" target="_blank" rel="noopener" aria-label="Instagram \\(otwiera się w nowej karcie\\)"`,
    ),
  )
  assert.ok(!one.includes('Facebook'), 'an icon that leads nowhere')
  await set({ facebook: `https://www.facebook.com/${tag}` })
  assert.ok((await page('/kontakt')).header.includes(`https://www.facebook.com/${tag}`))
})

test('header: a closed form leads back to the list of trips', async () => {
  const started = await makeTrip(true, inDays(-1, 5))
  const { main } = await page(`/wyjazdy/${started.slug}/zapis`)
  assert.match(main, /<a [^>]*href="\/wyjazdy"[^>]*>Zobacz inne wyjazdy/)
})
