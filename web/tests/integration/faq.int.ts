import assert from 'node:assert/strict'

import { dropVersionsSince, http, makeAdmin, payload, tag, test } from './harness'

/**
 * The FAQ page (20.12.2026): a card per question over `<details>` — answers in
 * the HTML closed or not (rule 8), every card closed at the start, numbered — and a card
 * beside the heading that leads to the contact form. The page is ISR, so the
 * HTML is read through the panel's preview, which skips every cache; a draft
 * save writes only a version, so the published FAQ is never touched.
 */

const BYPASS = '__prerender_bypass'

const doc = (words: string) => ({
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

function bypassCookie(response: Response): string | null {
  for (const line of response.headers.getSetCookie()) {
    const pair = line.split(';')[0]!
    if (pair.startsWith(`${BYPASS}=`) && pair.length > BYPASS.length + 1) return pair
  }
  return null
}

async function previewOf(heading: string, rows: { question: string; answer: string }[]) {
  const started = new Date().toISOString()
  dropVersionsSince('faq-page', started)
  const admin = await makeAdmin()
  await payload.updateGlobal({
    slug: 'faq-page',
    locale: 'pl',
    data: {
      heading,
      questions: rows.map((row) => ({ question: row.question, answer: doc(row.answer) })),
    },
    draft: true,
    overrideAccess: true,
  })
  const start = await http('/api/draft-preview?page=faq-page&locale=pl', {
    headers: { cookie: `payload-token=${admin.token}` },
  })
  assert.equal(start.status, 307)
  const bypass = bypassCookie(start)
  assert.ok(bypass, 'no draft-mode cookie')
  return (
    await http('/faq', { headers: { cookie: `${bypass}; payload-token=${admin.token}` } })
  ).text()
}

test('faq: numbered cards, all closed, every answer in the HTML, a way to the contact form', async () => {
  const html = await previewOf(`Pytania ${tag}`, [
    { question: `Pierwsze ${tag}?`, answer: `Odpowiedź pierwsza ${tag}` },
    { question: `Drugie ${tag}?`, answer: `Odpowiedź druga ${tag}` },
    { question: `Trzecie ${tag}?`, answer: `Odpowiedź trzecia ${tag}` },
  ])
  assert.equal(
    (html.match(/<details[^>]*class="faq-card"/g) ?? []).length,
    3,
    'a card per question',
  )
  // Every card starts closed, on a visit and after a reload (21.12.2026).
  assert.equal((html.match(/<details[^>]*\sopen=""/g) ?? []).length, 0, 'a card starts open')
  for (const number of ['01', '02', '03']) {
    assert.ok(html.includes(`>${number}</span>`), `card ${number} is not numbered`)
  }
  // Rule 8: an answer in a closed card is still in the page.
  assert.ok(
    html.includes(`Odpowiedź trzecia ${tag}`),
    'a closed card hides its answer from the HTML',
  )
  // The card for a visitor whose question is not here.
  assert.match(
    html,
    /<a[^>]*href="\/kontakt"[^>]*>Zadaj pytanie<\/a>/,
    'no way to the contact form',
  )
  // The focus ring is navy by default: on this card's navy end nobody would see it.
  assert.match(html, /<div class="[^"]*from-accent[^"]*\[--focus:var\(--color-on-ink\)\]/)
  assert.equal((html.match(/<h1[\s>]/g) ?? []).length, 1, 'exactly one <h1> (rule 10)')
  assert.ok(html.includes(`Pytania ${tag}`), 'the heading from the panel')
})

test('faq: a page with no questions says "being prepared" and offers no card to ask', async () => {
  const html = (await previewOf(`Puste ${tag}`, [])).replaceAll('\u00A0', ' ')
  assert.ok(html.includes('Treść tej strony jest w przygotowaniu'), 'no "being prepared" line')
  assert.ok(!html.includes('faq-card'), 'cards on an empty page')
  assert.ok(!html.includes('Zadaj pytanie'), 'a card to ask about nothing')
})
