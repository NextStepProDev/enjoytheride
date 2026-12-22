import assert from 'node:assert/strict'

import { http, test } from './harness'

/** The language routing as a visitor meets it (src/proxy.ts). */

test('Polish home at the root, English under /en', async () => {
  const pl = await http('/')
  assert.equal(pl.status, 200)
  assert.match(await pl.text(), /<html lang="pl"/)
  const en = await http('/en')
  assert.equal(en.status, 200)
  assert.match(await en.text(), /<html lang="en"/)
})

test('/pl redirects permanently to the address without the prefix', async () => {
  const response = await http('/pl')
  assert.equal(response.status, 308)
  assert.equal(new URL(response.headers.get('location')!, 'http://x').pathname, '/')
})

test("a request that inherits the rewrite marker is still rewritten — a server action's redirect copies the headers", async () => {
  // Found 20.12.2026: after "Potwierdź" on the newsletter page the Polish
  // visitor saw a 404 — the action redirects to an address without a prefix,
  // Next fetches it with the action request's headers (the proxy had marked
  // that one as rewritten), and the proxy let it through unrewritten.
  for (const path of ['/faq', '/newsletter/potwierdz?result=confirmed', '/kontakt']) {
    const response = await http(path, { headers: { 'x-locale-rewritten': '1' } })
    assert.equal(response.status, 200, `${path} with the marker: ${response.status}`)
  }
  // The marker's own job stays: the SECOND pass sees /pl/… and must not redirect.
  const second = await http('/pl/faq', { headers: { 'x-locale-rewritten': '1' } })
  assert.equal(second.status, 200, '/pl/faq with the marker must be served, not redirected')
  // Without it, /pl/… is still redirected away.
  assert.equal((await http('/pl/faq')).status, 308)
})

test('each page carries its hreflang pair', async () => {
  const html = await (await http('/en')).text()
  assert.match(html, /hrefLang="pl"|hreflang="pl"/i)
  assert.match(html, /hrefLang="x-default"|hreflang="x-default"/i)
})

test('robots, sitemap and the panel are not caught by the language routing', async () => {
  assert.equal((await http('/robots.txt')).status, 200)
  assert.equal((await http('/sitemap.xml')).status, 200)
  assert.ok([200, 302, 307].includes((await http('/admin')).status))
})

test('an unknown address answers 404 in its own language', async () => {
  const pl = await http('/nie-ma-takiej-strony')
  assert.equal(pl.status, 404)
  assert.match(await pl.text(), /Nie ma takiej strony/)
  const en = await http('/en/no-such-page')
  assert.equal(en.status, 404)
  const enHtml = (await en.text()).replaceAll('\u00A0', ' ')
  assert.match(enHtml, /Page not found/)
  // `fixOrphans` binds one-letter words with a no-break space ("i\u00A0wolne",
  // "a\u00A0date") — both pages are read with it turned back into a space.
  // The ways back (22.12.2026): the most looked-for pages as cards, each
  // with its line — text only the 404 renders (the menu has the same links).
  // Read from the page's data: Next sends a 404's HTML body empty (CLAUDE.md,
  // "Every 404").
  const plHtml = (await (await http('/nie-ma-takiej-strony')).text()).replaceAll('\u00A0', ' ')
  for (const line of [
    'Tej trasy nie ma',
    'Najczęściej szukane',
    'Najbliższe terminy, trasy i wolne miejsca.',
    'Zapytaj o wyjazd albo termin.',
  ]) {
    assert.ok(plHtml.includes(line), `the Polish 404 lacks "${line}"`)
  }
  for (const line of ['This road', 'Most looked for', 'Ask about a trip or a date.']) {
    assert.ok(enHtml.includes(line), `the English 404 lacks "${line}"`)
  }
})

test('only the home page declares the home page as canonical', async () => {
  const html = await (await http('/en/no-such-page')).text()
  assert.doesNotMatch(html, /rel="canonical"/)
  assert.match(await (await http('/en')).text(), /rel="canonical" href="[^"]*\/en"/)
})
