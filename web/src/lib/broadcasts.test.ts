import assert from 'node:assert/strict'
import { test } from 'node:test'

import { dedupeRecipients, hasEnglishVersion, queueFailure, versionFor } from '@/lib/broadcasts'
import { hasText, renderRichText, type LexicalNode } from '@/lib/email/richText'
import { broadcastEmail } from '@/lib/email/templates'

// --- rich text (from abcwspinania) --------------------------------------------

const text = (value: string, format = 0): LexicalNode => ({ type: 'text', text: value, format })
const paragraph = (...children: LexicalNode[]): LexicalNode => ({ type: 'paragraph', children })
const doc = (...children: LexicalNode[]) => ({ root: { type: 'root', children } })

test('rich text: paragraphs, formatting and a heading come out as email HTML and as text', () => {
  const out = renderRichText(
    doc(
      { type: 'heading', tag: 'h2', children: [text('Zmiana planu')] },
      paragraph(text('Zbiórka o '), text('9:00', 1), text(' pod hotelem.')),
    ),
  )
  assert.match(out.html, /Zmiana planu<\/p>/)
  assert.match(out.html, /<strong>9:00<\/strong>/)
  assert.equal(out.text, 'ZMIANA PLANU\n\nZbiórka o 9:00 pod hotelem.')
})

test('rich text: every piece of text is escaped — nothing typed in the panel becomes markup', () => {
  const out = renderRichText(doc(paragraph(text('<script>alert(1)</script> & "x"'))))
  assert.doesNotMatch(out.html, /<script>/)
  assert.match(out.html, /&lt;script&gt;alert\(1\)&lt;\/script&gt; &amp; &quot;x&quot;/)
})

test('rich text: http, mailto and tel stay links; anything else becomes plain text', () => {
  const link = (url: string): LexicalNode => ({
    type: 'link',
    fields: { url, linkType: 'custom' },
    children: [text('tutaj')],
  })
  const ok = renderRichText(doc(paragraph(link('https://enjoy-the-ride.eu/wyjazdy'))))
  assert.match(ok.html, /<a href="https:\/\/enjoy-the-ride\.eu\/wyjazdy"/)
  assert.equal(ok.text, 'tutaj (https://enjoy-the-ride.eu/wyjazdy)')
  const bad = renderRichText(doc(paragraph(link('javascript:alert(1)'))))
  assert.doesNotMatch(bad.html, /<a |javascript/)
  assert.equal(bad.text, 'tutaj')
})

test('rich text: lists, and an empty editor counts as no text', () => {
  const item = (...children: LexicalNode[]): LexicalNode => ({ type: 'listitem', children })
  const out = renderRichText(
    doc({ type: 'list', listType: 'bullet', children: [item(text('Kask')), item(text('Bidon'))] }),
  )
  assert.equal(out.text, '- Kask\n- Bidon')
  assert.equal(hasText(doc(paragraph())), false)
  assert.equal(hasText(null), false)
  assert.equal(hasText(doc(paragraph(text('Hej')))), true)
})

// --- recipients, versions, failures --------------------------------------------

test('broadcasts: one email per address, first entry wins, case and spaces ignored', () => {
  const list = dedupeRecipients([
    { email: 'Anna@X.pl ', language: 'en' },
    { email: 'anna@x.pl', language: 'pl' },
    { email: 'jan@x.pl', language: 'pl' },
    { email: '  ', language: 'pl' },
  ])
  assert.deepEqual(
    list.map((r) => [r.email, r.language]),
    [
      ['anna@x.pl', 'en'],
      ['jan@x.pl', 'pl'],
    ],
  )
})

test('broadcasts: English goes out only when both its subject and its text are written', () => {
  const pl = { subject: 'Temat', content: doc(paragraph(text('Treść'))) }
  const full = { ...pl, subjectEn: 'Subject', contentEn: doc(paragraph(text('Body'))) }
  assert.equal(hasEnglishVersion(full), true)
  assert.equal(hasEnglishVersion({ ...full, subjectEn: ' ' }), false)
  assert.equal(hasEnglishVersion({ ...full, contentEn: doc(paragraph()) }), false)
  assert.deepEqual([versionFor('en', full).lang, versionFor('en', full).subject], ['en', 'Subject'])
  assert.equal(versionFor('pl', full).subject, 'Temat')
  assert.deepEqual([versionFor('en', pl).lang, versionFor('en', pl).subject], ['pl', 'Temat'])
})

test('broadcasts: the daily limit pauses the whole broadcast; an address fails alone', () => {
  const brevo = (status: number, body = '{}') =>
    new Error(`Brevo refused the email: ${status} ${body}`)
  assert.equal(queueFailure(brevo(402, '{"message":"not enough credits"}')), 'pause')
  assert.equal(queueFailure(brevo(429)), 'pause')
  assert.equal(queueFailure(brevo(401)), 'pause')
  assert.equal(queueFailure(brevo(400, '{"message":"invalid email"}')), 'recipient')
  assert.equal(queueFailure(brevo(503)), 'retry')
  assert.equal(queueFailure(new Error('fetch failed')), 'retry')
})

test('broadcasts: the email says why it came, in its language, with the body escaped', () => {
  const body = renderRichText(doc(paragraph(text('Zbiórka <o 9>'))))
  const pl = broadcastEmail('pl', {
    subject: 'Zmiana\ngodziny',
    body,
    reason: { kind: 'trip', label: 'Istria, 3–10 maja 2027' },
  })
  assert.equal(pl.subject, 'Zmiana godziny')
  assert.match(pl.html, /Zbiórka &lt;o 9&gt;/)
  assert.match(pl.text, /masz zapis na wyjazd: Istria, 3–10 maja 2027/)
  const en = broadcastEmail('en', { subject: 'News', body, reason: { kind: 'upcoming' } })
  assert.match(en.text, /you are booked on an upcoming trip/)
  assert.match(en.html, /<html lang="en">/)
})

test('newsletter: the email carries its way out — a note and an escaped unsubscribe link', () => {
  const body = renderRichText(doc(paragraph(text('Ruszyły zapisy.'))))
  const url = 'https://example.test/newsletter/wypisz?token=abc&x="1"'
  for (const [lang, label] of [
    ['pl', 'Wypisz się z newslettera'],
    ['en', 'Unsubscribe from the newsletter'],
  ] as const) {
    const email = broadcastEmail(lang, {
      subject: 'Nowe wyjazdy',
      body,
      reason: { kind: 'newsletter', unsubscribeUrl: url },
    })
    assert.ok(email.text.includes(`${label}: ${url}`), email.text)
    assert.ok(
      email.html.includes(
        `href="https://example.test/newsletter/wypisz?token=abc&amp;x=&quot;1&quot;"`,
      ),
      'the link is not escaped',
    )
    assert.ok(email.html.includes(`>${label}</a>`))
  }
  // A participant's broadcast has no unsubscribe link: it is service mail.
  const service = broadcastEmail('pl', { subject: 'Zbiórka', body, reason: { kind: 'upcoming' } })
  assert.ok(!service.text.includes('Wypisz'))
})
