import assert from 'node:assert/strict'

import { http, makeAdmin, test } from './harness'

/**
 * The content pages Agata writes in the panel (`globals/`, `gallery-photos`):
 * each answers in its own language under its own name, 404s under the other
 * language's name, is in the sitemap, and the language switch leads to its pair.
 *
 * Content itself is not asserted: pages are ISR (`revalidate = 300`), so on
 * the standalone server in CI a text saved here shows only after a refresh.
 */

const PAGES: [pl: string, en: string][] = [
  ['/wyjazdy', '/en/trips'],
  ['/dlaczego-z-nami', '/en/why-us'],
  ['/faq', '/en/faq'],
  ['/o-nas', '/en/about'],
  ['/galeria', '/en/gallery'],
  ['/kontakt', '/en/contact'],
  ['/ogolne-warunki-uczestnictwa', '/en/terms-of-participation'],
  ['/zabezpieczenie-finansowe', '/en/financial-guarantee'],
  ['/standardowy-formularz-informacyjny', '/en/standard-information-form'],
  ['/regulamin', '/en/terms-of-service'],
  ['/polityka-prywatnosci', '/en/privacy-policy'],
]

test('content pages answer in both languages, each with one h1 and a switch to its pair', async () => {
  for (const [pl, en] of PAGES) {
    for (const [path, lang, pair] of [
      [pl, 'pl', en],
      [en, 'en', pl],
    ] as const) {
      const response = await http(path)
      assert.equal(response.status, 200, `${path} → ${response.status}`)
      const html = await response.text()
      assert.match(html, new RegExp(`<html lang="${lang}"`), `${path}: wrong language`)
      assert.equal(html.match(/<h1[\s>]/g)?.length, 1, `${path}: not exactly one <h1>`)
      // Underlined by hand, like the logo (`HandUnderlined`), inside the <h1>.
      assert.match(
        html,
        /<h1[^>]*>(?:(?!<\/h1>)[\s\S])*data-hand-underline/,
        `${path}: no underline`,
      )
      assert.ok(html.includes(`href="${pair}"`), `${path}: no link to ${pair}`)
    }
  }
})

test('a page name answers 404 under the other language', async () => {
  for (const path of ['/en/o-nas', '/about', '/en/kontakt', '/gallery', '/en/regulamin']) {
    assert.equal((await http(path)).status, 404, path)
  }
})

test('every content page is in the sitemap, with its English pair', async () => {
  const xml = await (await http('/sitemap.xml')).text()
  for (const [pl, en] of PAGES) {
    assert.ok(xml.includes(`${pl}</loc>`), `${pl} missing from the sitemap`)
    assert.ok(xml.includes(`${en}</loc>`), `${en} missing from the sitemap`)
  }
  assert.ok(!xml.includes('/o-mailach'), 'the email page is noindex — not in the sitemap')
})

test('the documents history is the panel’s only; their text is public', async () => {
  for (const slug of [
    'terms-of-participation',
    'financial-guarantee',
    'standard-information-form',
    'terms-of-service',
    'privacy-policy',
  ]) {
    assert.equal((await http(`/api/globals/${slug}`)).status, 200, `${slug} not readable`)
    const versions = await http(`/api/globals/${slug}/versions`)
    assert.equal(versions.status, 403, `${slug} versions readable by anyone: ${versions.status}`)
  }
  const { token } = await makeAdmin()
  const versions = await http('/api/globals/terms-of-participation/versions', { token })
  assert.equal(versions.status, 200)
})

test('only the panel uploads to the gallery or edits a page', async () => {
  const upload = await http('/api/gallery-photos', { method: 'POST', body: '{}' })
  assert.equal(upload.status, 403)
  const edit = await http('/api/globals/about-page', {
    method: 'POST',
    body: JSON.stringify({ heading: 'Nope' }),
  })
  assert.equal(edit.status, 403)
})
