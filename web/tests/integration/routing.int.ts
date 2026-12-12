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
  assert.match(await en.text(), /Page not found/)
})

test('only the home page declares the home page as canonical', async () => {
  const html = await (await http('/en/no-such-page')).text()
  assert.doesNotMatch(html, /rel="canonical"/)
  assert.match(await (await http('/en')).text(), /rel="canonical" href="[^"]*\/en"/)
})
