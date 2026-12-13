import assert from 'node:assert/strict'

import { http, test } from './harness'

/**
 * The unsubscribe header of every email leads to our route, not Brevo's list
 * (src/app/(frontend)/[lang]/o-mailach/wypisz/route.ts). A click there must
 * never unsubscribe anyone — it only explains.
 */

function location(response: Response): string {
  return new URL(response.headers.get('location') ?? '', 'http://x').pathname
}

test('unsubscribe: a click leads to the page in the language of the address', async () => {
  const pl = await http('/o-mailach/wypisz')
  assert.equal(pl.status, 303)
  assert.equal(location(pl), '/o-mailach')
  const en = await http('/en/o-mailach/wypisz')
  assert.equal(en.status, 303)
  assert.equal(location(en), '/en/about-emails')
})

test("unsubscribe: Gmail's one-click POST is answered 200", async () => {
  // RFC 8058: the body Gmail sends.
  const response = await http('/o-mailach/wypisz', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: 'List-Unsubscribe=One-Click',
  })
  assert.equal(response.status, 200)
})

test('the page explaining booking emails exists once per language, not indexed', async () => {
  const pl = await http('/o-mailach')
  assert.equal(pl.status, 200)
  const plHtml = await pl.text()
  // "o" is glued to the next word with a no-break space (rule 26).
  assert.match(plHtml, /Maile o(\u00a0|&nbsp;)Twoim zapisie/)
  assert.match(plHtml, /<meta name="robots" content="noindex"/)
  const en = await http('/en/about-emails')
  assert.equal(en.status, 200)
  assert.match(await en.text(), /Emails about your booking/)
  // The other language's route name is not a page.
  assert.equal((await http('/en/o-mailach')).status, 404)
  assert.equal((await http('/about-emails')).status, 404)
})
