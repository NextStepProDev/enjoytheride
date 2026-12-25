import assert from 'node:assert/strict'

import { cleanup, http, makeTrip, payload, tag, test } from './harness'

/**
 * The header (`SiteHeader`, `HeaderNav`) and the page behind its "Zapisz się",
 * `/zapisy` ↔ `/en/book` (`components/pages/ChooseTripPage.tsx`).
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
  assert.deepEqual(linksSaying((await page('/kontakt')).header, 'Zapisz się'), ['/zapisy'])
  assert.deepEqual(linksSaying((await page('/en/contact')).header, 'Book now'), ['/en/book'])

  const trip = await page(`/wyjazdy/${open.slug}`)
  assert.deepEqual(linksSaying(trip.header, 'Zapisz się'), [
    '/zapisy',
    `/wyjazdy/${open.slug}/zapis`,
  ])
  // The page's own mark shows the second link instead of the first (`globals.css`).
  assert.match(trip.main, /^<main[^>]*data-bookable=""/)
  const finished = await page(`/wyjazdy/${past.slug}`)
  assert.doesNotMatch(finished.main, /data-bookable/, 'a finished trip has no form')

  // While booking: gone, a click would lose the form.
  for (const path of ['/zapisy', `/wyjazdy/${open.slug}/zapis`]) {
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
  const css = (await Promise.all(sheets.map(async (path) => (await http(path)).text()))).join('')
  for (const name of ['on-bookable', 'not-on-bookable']) {
    // The whole rule: the mark stands before the class in one, after it in the other.
    const rule = css.match(new RegExp(`[^{}]*\\.${name}\\\\:hidden[^{}]*\\{[^}]*\\}`))?.[0] ?? ''
    assert.match(rule, /:has\(\[data-bookable\]\)/, name)
    assert.match(rule, /display:\s*none/, name)
  }
})

test('header: the logo as drawn on light pages, the white one on the photo', async () => {
  // In the header itself: the footer has the white one too.
  const { header } = await page('/zapisy')
  const logo = (file: string) =>
    new RegExp(`<img alt="Enjoy the Ride"[^>]*class="([^"]*)"[^>]*src="/logo/${file}"`).exec(header)
  assert.ok(logo('logo-color.svg')?.[1]?.split(' ').includes('on-photo:hidden'))
  assert.ok(logo('logo-white.svg')?.[1]?.split(' ').includes('not-on-photo:hidden'))
})

test('header: the flag of the other language, named for screen readers', async () => {
  const [pl, en] = [await page('/zapisy'), await page('/en/book')]
  assert.match(pl.header, /<a [^>]*aria-label="English"[^>]*href="\/en\/book"/)
  assert.match(pl.header, /src="\/images\/flag-gb\.svg"/)
  assert.match(en.header, /<a [^>]*aria-label="Polski"[^>]*href="\/zapisy"/)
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
  const one = (await page('/zapisy')).header
  assert.match(
    one,
    new RegExp(
      `<a href="https://www.instagram.com/${tag}/" target="_blank" rel="noopener" aria-label="Instagram \\(otwiera się w nowej karcie\\)"`,
    ),
  )
  assert.ok(!one.includes('Facebook'), 'an icon that leads nowhere')
  await set({ facebook: `https://www.facebook.com/${tag}` })
  assert.ok((await page('/zapisy')).header.includes(`https://www.facebook.com/${tag}`))
})

test('choose a trip: the ones to book now, each leading to its form', async () => {
  const [open, full] = [await makeTrip(true, inDays(30, 37)), await makeTrip(true, inDays(40, 47))]
  const [started, draft] = [
    await makeTrip(true, inDays(-1, 5)),
    await makeTrip(false, inDays(9, 9)),
  ]
  await payload.update({
    collection: 'trips',
    id: full.id,
    data: { bookingStatus: 'full', _status: 'published' },
    overrideAccess: true,
  })
  const { html, main } = await page('/zapisy')
  assert.match(html, /<meta name="robots" content="noindex, follow"/)
  assert.equal(html.match(/<h1[\s>]/g)?.length, 1, 'exactly one h1')
  const row = (slug: string) =>
    main.split('<li').find((item) => item.includes(`href="/wyjazdy/${slug}/zapis"`))
  assert.ok(row(open.slug)?.includes('Zapisz się →'))
  assert.ok(row(full.slug)?.includes('Brak miejsc'))
  assert.ok(row(full.slug)?.includes('Lista rezerwowa →'), 'a full trip takes a waiting list')
  // By the whole address: "…-1" is a part of "…-12".
  assert.equal(row(started.slug), undefined, 'a trip that has started is closed')
  assert.equal(row(draft.slug), undefined, 'a draft trip')
  const at = (slug: string) => main.indexOf(`/${slug}/zapis"`)
  assert.ok(at(open.slug) < at(full.slug), 'the soonest first')

  // Not translated yet, so not offered in English — and each address in its own language only.
  assert.ok(!(await page('/en/book')).main.includes(`/${open.slug}/book"`))
  assert.equal((await http('/en/zapisy')).status, 404)
  assert.equal((await http('/book')).status, 404)
  assert.ok(!(await (await http('/sitemap.xml')).text()).includes('/zapisy'))

  // The closed form shows the way to the open ones.
  const closed = (await page(`/wyjazdy/${started.slug}/zapis`)).main
  assert.match(closed, /<a [^>]*href="\/zapisy"/)
})
