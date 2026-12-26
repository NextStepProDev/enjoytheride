import assert from 'node:assert/strict'
import { test } from 'node:test'

import { escapeHtml, renderEmail } from '@/lib/email/layout'
import {
  bookingNoticeEmail,
  bookingReceivedEmail,
  contactNoticeEmail,
  panelAccountChangedEmail,
} from '@/lib/email/templates'

const panelChange = {
  name: 'Agata Kowalska',
  password: true,
  changedAt: new Date('2026-10-13T10:05:00Z'),
  forgotUrl: 'https://x.pl/admin/forgot',
}

test('a panel password change names what changed and when, in Polish time', () => {
  const email = panelAccountChangedEmail(panelChange)
  assert.match(email.subject, /Zmieniono hasło do panelu — Enjoy the Ride/)
  assert.match(email.text, /Cześć Agata!/)
  // 10:05 UTC is 12:05 in Poland in October (summer time).
  assert.match(email.text, /12:05/)
})

test('it tells the owner how to get the account back if it was not them', () => {
  const email = panelAccountChangedEmail(panelChange)
  assert.match(email.text, /Nie pamiętasz hasła\?/)
  assert.ok(email.html.includes('href="https://x.pl/admin/forgot"'))
  assert.match(email.text, /https:\/\/x\.pl\/admin\/forgot/)
})

test('a change made from another account says from which one', () => {
  const own = panelAccountChangedEmail(panelChange)
  const other = panelAccountChangedEmail({ ...panelChange, changedBy: 'mateusz@x.pl' })
  assert.doesNotMatch(own.text, /Zmienione z konta/)
  assert.match(other.text, /Zmienione z konta: mateusz@x\.pl/)
})

test('a changed address is named, with a warning that resets now go there', () => {
  const both = panelAccountChangedEmail({ ...panelChange, newEmail: 'nowy@x.pl' })
  const onlyEmail = panelAccountChangedEmail({
    ...panelChange,
    password: false,
    newEmail: 'nowy@x.pl',
  })
  assert.match(both.subject, /hasło i adres e-mail/)
  assert.match(onlyEmail.subject, /Zmieniono adres e-mail do panelu/)
  assert.match(both.text, /Nowy adres: nowy@x\.pl/)
  assert.match(both.text, /poszedłby na nowy adres/)
  assert.doesNotMatch(panelAccountChangedEmail(panelChange).text, /Nowy adres/)
})

test('after an address change it does not send the owner to "forgot password"', () => {
  // The reset link now goes to the NEW address — after a takeover, the
  // intruder's. Pointing the owner there would hand them the account.
  const email = panelAccountChangedEmail({ ...panelChange, newEmail: 'obcy@x.pl' })
  assert.ok(!email.html.includes('href="https://x.pl/admin/forgot"'))
  assert.doesNotMatch(email.text, /ustaw od razu nowe hasło/)
  assert.match(email.text, /Mateusz/)
})

test('every value in the layout is escaped', () => {
  const { html } = renderEmail({
    lang: 'pl',
    heading: '<script>x</script>',
    paragraphs: ['a & "b"'],
    details: [['Imię', "<img src=x onerror='y'>"]],
  })
  assert.ok(!html.includes('<script>x'))
  assert.ok(!html.includes('<img src=x'))
  assert.equal(escapeHtml(`<&>"'`), '&lt;&amp;&gt;&quot;&#39;')
})

const booking = {
  lang: 'pl' as const,
  firstName: 'Anna',
  lastName: 'Kowalska',
  tripTitle: 'Dolomity',
  startDate: '2027-06-20T12:00:00Z',
  endDate: '2027-06-27T12:00:00Z',
  price: 6490,
  extras: [],
  deposit: 1947,
  depositPercent: 30,
  waitlist: false,
}

test('the booking email says place or waiting list, in the participant’s language', () => {
  const placed = bookingReceivedEmail(booking)
  assert.match(placed.subject, /^Zapis przyjęty: Dolomity/)
  assert.match(placed.text, /Twoje miejsce jest zarezerwowane\./)
  assert.match(placed.text, /Zaliczka: 30% \(1\s947\szł\)/)
  const old = bookingReceivedEmail({ ...booking, deposit: 1500, depositPercent: null })
  assert.match(old.text, /Zaliczka: 1\s500\szł/, 'a booking from before the percent')
  const waiting = bookingReceivedEmail({ ...booking, waitlist: true })
  assert.match(waiting.subject, /^Lista rezerwowa: Dolomity/)
  assert.match(waiting.text, /liście rezerwowej/)
  const english = bookingReceivedEmail({ ...booking, lang: 'en', deposit: 0 })
  assert.match(english.subject, /^Booking received: Dolomity/)
  assert.doesNotMatch(english.text, /deposit/i, 'no word of a deposit without one')
})

test('the booking emails list the extras, and say the price holds them', () => {
  const withExtras = { ...booking, price: 7390, extras: ['Rower: M — 600 zł', 'Pokój — 300 zł'] }
  const { text, html } = bookingReceivedEmail(withExtras)
  assert.match(text, /Dodatki: Rower: M — 600 zł\nPokój — 300 zł\nCena z dodatkami: 7\s390\szł/)
  assert.match(html, /Rower: M — 600 zł<br>/)
  assert.doesNotMatch(bookingReceivedEmail(booking).text, /[Dd]odatk/, 'extras nobody chose')
  assert.match(bookingReceivedEmail({ ...withExtras, lang: 'en' }).text, /Price with extras: PLN/)
  const person = { email: '', phone: '', birthDate: '', address: '', panelUrl: '' }
  assert.match(
    bookingNoticeEmail({ ...withExtras, ...person }).text,
    /Dodatki: Rower: M — 600 zł\nPokój — 300 zł\nCena z dodatkami: 7\s390\szł/,
  )
})

test('every email is headed by the logo from our own site, its alt the brand', () => {
  const before = process.env.PUBLIC_URL
  process.env.PUBLIC_URL = 'https://enjoy-the-ride.example/'
  try {
    const { html, text } = renderEmail({ lang: 'pl', heading: 'Cześć', paragraphs: ['Treść.'] })
    assert.match(
      html,
      /<img src="https:\/\/enjoy-the-ride\.example\/logo\/original-color\.png" width="170" height="122" alt="Enjoy the Ride"/,
    )
    // The logo brings its own sky ground.
    assert.doesNotMatch(html, /#0bc0f5/, 'a ground of ours around the logo')
    // The text part carries no image, only words.
    assert.ok(!text.includes('original-color.png'))
  } finally {
    if (before === undefined) delete process.env.PUBLIC_URL
    else process.env.PUBLIC_URL = before
  }
})

test('a contact message reaches Agata whole, escaped, with the trip and a way to the panel', () => {
  const email = contactNoticeEmail({
    name: 'Anna <b>Kowalska</b>',
    email: 'anna@example.com',
    phone: '+48 600 100 200',
    topic: 'Wyjazd z oferty',
    trip: 'Majorka, 13–20.03.2027',
    message: 'Czy mogę przyjechać\nz własnym rowerem?',
    lang: 'en',
    panelUrl: 'https://example.com/admin/collections/messages/7',
  })
  assert.equal(email.subject, 'Wiadomość ze strony: Anna <b>Kowalska</b> — Majorka, 13–20.03.2027')
  assert.ok(!email.html.includes('<b>Kowalska</b>'), 'the name was not escaped')
  for (const part of [
    '+48 600 100 200',
    'Majorka, 13–20.03.2027',
    'z własnym rowerem?',
    '/admin/collections/messages/7',
  ]) {
    assert.ok(email.text.includes(part), part)
  }
  assert.match(email.text, /po angielsku/, 'an English message should say so')
  // Without a phone, a topic or a trip, no empty rows.
  const bare = contactNoticeEmail({
    name: 'Jan',
    email: 'jan@example.com',
    message: 'Pytanie o termin.',
    lang: 'pl',
    panelUrl: 'https://example.com/admin/collections/messages/8',
  })
  assert.ok(!bare.text.includes('Telefon'), bare.text)
  assert.ok(!bare.text.includes('Wyjazd:'), bare.text)
  assert.equal(bare.subject, 'Wiadomość ze strony: Jan')
})
