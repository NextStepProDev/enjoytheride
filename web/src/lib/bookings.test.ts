import { test } from 'node:test'
import assert from 'node:assert/strict'

import { streetLine } from '@/lib/bookingAddress'
import {
  ageOn,
  checkBooking,
  birthDateForStorage,
  combinePhone,
  PHONE_PREFIXES,
  composeBirthDate,
  parseDay,
} from '@/lib/bookingForm'
import en from '@/i18n/dictionaries/en'
import pl from '@/i18n/dictionaries/pl'
import {
  BOOKING_SOURCES,
  bookingSourceLabel,
  newBookingStatus,
  normalizeEmail,
  placesLeft,
  samePerson,
  tripBookingStatus,
  tripWithFreedPlace,
} from '@/lib/bookings'
import {
  BOOKING_CONSENT_VERSION,
  bookingConsentForStorage,
  bookingConsentText,
  IMAGE_CONSENT_VERSION,
  imageConsentForStorage,
  imageConsentText,
  NEWSLETTER_CONSENT_VERSION,
  newsletterConsentForStorage,
  newsletterConsentText,
  PRIVACY_LINK_TEXT,
} from '@/lib/consent'

test('one address, two people: told apart by first name and birth date', () => {
  const anna = { firstName: 'Anna', birthDate: birthDateForStorage('1990-03-01') }
  for (const again of [
    { ...anna },
    { ...anna, firstName: '  ANNA ' },
    // The panel's picker and older rows write the same day as another instant.
    { ...anna, birthDate: '1990-02-28T23:00:00.000Z' },
  ]) {
    assert.ok(samePerson(anna, again), JSON.stringify(again))
  }
  const [zaneta, decomposed] = ['Żaneta', 'Żaneta'.normalize('NFD')]
  assert.ok(samePerson({ ...anna, firstName: zaneta }, { ...anna, firstName: decomposed }))
  for (const other of [
    { ...anna, firstName: 'Piotr' },
    { ...anna, birthDate: birthDateForStorage('1990-03-02') },
    // A booking by phone without a birth date: a second row beats a lost person.
    { ...anna, birthDate: null },
  ]) {
    assert.ok(!samePerson(anna, other), JSON.stringify(other))
  }
  assert.ok(!samePerson({ firstName: 'Anna' }, { firstName: 'Anna' }), 'neither date known')
})

test('places are counted: none left means full, whatever the panel says', () => {
  assert.equal(placesLeft(10, 3), 7)
  assert.equal(placesLeft(10, 12), 0, 'never below zero')
  assert.equal(tripBookingStatus('open', 10, 10, 0), 'full')
  assert.equal(tripBookingStatus('last_places', 10, 11, 0), 'full')
  assert.equal(tripBookingStatus('open', 10, 9, 0), 'open')
  assert.equal(tripBookingStatus('last_places', 10, 2, 0), 'last_places', 'Agata’s label stays')
  assert.equal(tripBookingStatus('full', 10, 0, 0), 'full', 'Agata may close a trip by hand')
  assert.equal(tripBookingStatus(null, 10, 0, 0), 'open')
})

test('a new booking gets a place or the waiting list', () => {
  assert.equal(newBookingStatus('open', 2, 1, 0), 'new')
  assert.equal(newBookingStatus('open', 2, 2, 0), 'waitlist')
  assert.equal(newBookingStatus('full', 20, 0, 0), 'waitlist')
  // A free place belongs to those who already wait.
  assert.equal(newBookingStatus('open', 2, 1, 1), 'waitlist')
  assert.equal(tripBookingStatus('last_places', 10, 2, 1), 'full')
})

test('an email is compared in lower case, trimmed', () => {
  assert.equal(normalizeEmail('  Ania.Kowalska@Example.PL '), 'ania.kowalska@example.pl')
})

test('days and ages', () => {
  assert.deepEqual(parseDay('2000-02-29'), { year: 2000, month: 2, day: 29 })
  assert.equal(parseDay('2001-02-29'), null, 'not a leap year')
  assert.equal(parseDay('2001-13-01'), null)
  assert.equal(parseDay('1.05.2001'), null)
  assert.equal(ageOn('2009-06-14', '2027-06-13'), 17, 'the day before the 18th birthday')
  assert.equal(ageOn('2009-06-14', '2027-06-14'), 18, 'on the birthday')
  assert.equal(birthDateForStorage('1990-03-01'), '1990-03-01T12:00:00.000Z')
})

const GOOD: Record<string, string> = {
  firstName: ' Anna ',
  lastName: 'Kowalska',
  email: 'Anna@Example.pl',
  phonePrefix: '+48',
  phone: '600 100 200',
  birthDate: '1990-03-01',
  street: 'Długa',
  houseNumber: '5',
  apartmentNumber: '2',
  postalCode: '00-001',
  city: 'Warszawa',
  country: 'Polska',
  emergencyName: 'Jan Bliski',
  emergencyPhone: '+48 600 200 300',
  companion: '',
  message: '',
  consent: 'on',
  terms: 'on',
}

function check(changes: Record<string, string | undefined>, withTerms = true, withSfi = false) {
  const form = { ...GOOD, ...changes }
  return checkBooking((name) => form[name], '2027-06-14', withTerms, withSfi)
}

test('a complete form passes, trimmed, the email in lower case', () => {
  const { values, errors } = check({})
  assert.deepEqual(errors, {})
  assert.equal(values.firstName, 'Anna')
  assert.equal(values.email, 'anna@example.pl')
})

test('each required field, the format checks and the two boxes', () => {
  for (const name of [
    'firstName',
    'lastName',
    'street',
    'houseNumber',
    'postalCode',
    'city',
    'country',
    'emergencyName',
    'emergencyPhone',
  ]) {
    assert.equal(check({ [name]: '  ' }).errors[name as 'city'], 'required', name)
  }
  assert.equal(check({ companion: '', message: '' }).errors.companion, undefined, 'optional')
  assert.equal(check({ email: 'anna@example' }).errors.email, 'email')
  assert.equal(check({ phone: '600 100' }).errors.phone, 'phone', 'too few digits')
  assert.equal(check({ phone: 'zadzwoń 600100200' }).errors.phone, 'phone')
  assert.equal(check({ lastName: 'x'.repeat(81) }).errors.lastName, 'tooLong')
  assert.equal(check({ consent: undefined }).errors.consent, 'consent')
  assert.equal(check({ terms: undefined }).errors.terms, 'terms')
  assert.equal(check({ terms: undefined }, false).errors.terms, undefined, 'no terms published')
  // The Standard Information Form: required only once published, and only a ticked box counts.
  assert.equal(check({}, true, true).errors.sfi, 'sfi')
  assert.equal(check({ sfi: 'on' }, true, true).errors.sfi, undefined)
  assert.equal(check({ sfi: 'yes' }, true, true).errors.sfi, 'sfi')
  assert.equal(check({}, true, false).errors.sfi, undefined, 'no form published')
})

test('the phone is the list\'s prefix and the number — one string, a typed "+" wins', () => {
  assert.equal(combinePhone('+48', '600 100 200'), '+48 600 100 200')
  assert.equal(combinePhone('+48', '+44 7700 900123'), '+44 7700 900123', 'its own prefix')
  assert.equal(combinePhone('', '600100200'), '600100200', 'no prefix chosen')
  // "00" is the same as "+": it was stored as "+48 0048 …", or refused as too long.
  assert.equal(combinePhone('+48', '0048 600 100 200'), '+48 600 100 200')
  assert.equal(combinePhone('+48', '00 49 1512 3456789'), '+49 1512 3456789')
  assert.equal(check({ phone: '0049 1512 3456789' }).errors.phone, undefined)
  // A prefix off the list (a tampered form) counts as none — the number is judged alone.
  const off = check({ phonePrefix: '+999', phone: '600 100 200' })
  assert.equal(off.values.phonePrefix, '')
  assert.equal(check({ phonePrefix: '+49', phone: '30 1234567' }).errors.phone, undefined)
  assert.equal(check({ phone: '12' }).errors.phone, 'phone')
  assert.equal(check({ emergencyPhone: 'brak' }).errors.emergencyPhone, 'phone')
})

test('the street line puts the house and the flat after the street', () => {
  assert.equal(streetLine({ street: 'Długa', houseNumber: '5', apartmentNumber: '2' }), 'Długa 5/2')
  assert.equal(streetLine({ street: 'Długa', houseNumber: '5' }), 'Długa 5')
  // A booking from before the split keeps its number inside the street.
  assert.equal(streetLine({ street: 'ul. Długa 5/2' }), 'ul. Długa 5/2')
  assert.equal(streetLine({}), '')
})

test('the invoice block is optional as a whole, the NIP checked when given', () => {
  assert.deepEqual(check({}).errors, {}, 'no invoice asked')
  // Started — the name and the address are needed, the NIP is not.
  const half = check({ invoiceName: 'Firma' }).errors
  assert.equal(half.invoiceStreet, 'required')
  assert.equal(half.invoicePostalCode, 'required')
  assert.equal(half.invoiceCity, 'required')
  assert.equal(half.invoiceNip, undefined)
  const whole = {
    invoiceName: 'Firma',
    invoiceStreet: 'Biznesowa 1',
    invoicePostalCode: '00-002',
    invoiceCity: 'Warszawa',
  }
  assert.deepEqual(check(whole).errors, {}, 'a private person: no NIP')
  assert.equal(check({ ...whole, invoiceNip: '123-456-32-19' }).errors.invoiceNip, 'nip')
  const ok = check({ ...whole, invoiceNip: 'PL 123-456-32-18' })
  assert.equal(ok.errors.invoiceNip, undefined)
  assert.equal(ok.values.invoiceNip, '1234563218', 'stored as digits')
  // Just a NIP is a start too.
  assert.equal(check({ invoiceNip: '1234563218' }).errors.invoiceName, 'required')
})

test('the discount code is kept in capitals; the voluntary boxes need nothing', () => {
  assert.equal(check({ discountCode: ' lato25 ' }).values.discountCode, 'LATO25')
  assert.equal(check({ discountCode: 'x'.repeat(41) }).errors.discountCode, 'tooLong')
  const none = check({})
  assert.equal(none.values.image, false)
  assert.equal(none.values.marketing, false)
  assert.deepEqual(none.errors, {}, 'a voluntary box left empty is no error')
  const ticked = check({ image: 'on', marketing: 'on' })
  assert.equal(ticked.values.image, true)
  assert.equal(ticked.values.marketing, true)
  assert.equal(check({ image: 'yes' }).values.image, false, 'only a ticked box counts')
})

test('the image consent is a consent with a version, and can be withdrawn', () => {
  const company = { name: 'Firma Agaty' }
  for (const lang of ['pl', 'en'] as const) {
    const text = imageConsentText(lang, company)
    assert.ok(text.includes('Firma Agaty'), lang)
    assert.equal(
      imageConsentForStorage(lang, company),
      `[${IMAGE_CONSENT_VERSION} ${lang}] ${text}`,
    )
    // Voluntary and withdrawable: the words say both.
    assert.match(text, /dobrowoln|voluntary/i, lang)
    assert.match(text, /wycof|withdraw/i, lang)
  }
})

test('the birth date is three number fields put together; the plain date still works', () => {
  assert.equal(composeBirthDate('14', '3', '1990'), '1990-03-14')
  assert.equal(composeBirthDate('1', '12', '2001'), '2001-12-01')
  const fromParts = check({
    birthDate: undefined,
    birthDay: '1',
    birthMonth: '3',
    birthYear: '1990',
  })
  assert.equal(fromParts.values.birthDate, '1990-03-01')
  assert.equal(fromParts.errors.birthDate, undefined)
  // Not a real day, a two-digit year, letters, a missing part: refused as a birth date.
  for (const [d, m, y] of [
    ['31', '2', '1990'],
    ['1', '3', '90'],
    ['a', '3', '1990'],
    ['', '3', '1990'],
    ['1', '3', ''],
  ]) {
    const bad = check({ birthDate: undefined, birthDay: d, birthMonth: m, birthYear: y })
    assert.equal(bad.errors.birthDate, 'birthDate', `${d}/${m}/${y}`)
  }
  assert.equal(
    check({ birthDate: undefined, birthDay: '1', birthMonth: '3', birthYear: '2015' }).errors
      .birthDate,
    'adult',
  )
  // Nothing typed at all: required.
  assert.equal(check({ birthDate: undefined }).errors.birthDate, 'required')
})

test('adults only: 18 on the first day of the trip', () => {
  assert.equal(check({ birthDate: '2009-06-15' }).errors.birthDate, 'adult')
  assert.equal(check({ birthDate: '2009-06-14' }).errors.birthDate, undefined)
  assert.equal(check({ birthDate: '1890-01-01' }).errors.birthDate, 'birthDate', 'a typo')
  assert.equal(check({ birthDate: '2030-01-01' }).errors.birthDate, 'birthDate', 'future')
  assert.equal(check({ birthDate: '14.06.1990' }).errors.birthDate, 'birthDate')
})

test('the consent names the organiser and is stored with its version and language', () => {
  const company = {
    name: 'Firma Agaty',
    street: 'ul. Polna 1',
    postalCode: '30-001',
    city: 'Kraków',
  }
  const pl = bookingConsentText('pl', company)
  assert.ok(pl.includes('Administratorem danych jest Firma Agaty, ul. Polna 1, 30-001 Kraków.'))
  assert.ok(bookingConsentText('en', company).includes('controller is Firma Agaty'))
  assert.equal(bookingConsentForStorage('pl', company), `[${BOOKING_CONSENT_VERSION} pl] ${pl}`)
  assert.ok(bookingConsentText('pl', null).includes('Administratorem danych jest Enjoy the Ride.'))
})

test('the clause points at the privacy policy and does not rest the booking on consent', () => {
  for (const lang of ['pl', 'en'] as const) {
    const text = bookingConsentText(lang, { name: 'Firma Agaty' })
    // The phrase the form turns into a link — exactly once, or the link breaks.
    assert.equal(text.split(PRIVACY_LINK_TEXT[lang]).length, 2, lang)
    // The booking is a CONTRACT (art. 6(1)(b) GDPR): a "consent" one could
    // withdraw would pretend the trip depends on it.
    assert.doesNotMatch(text, /wyrażam zgodę|I agree to the processing|withdraw/i, lang)
  }
  assert.notEqual(BOOKING_CONSENT_VERSION, '2026-12-18', 'the wording changed: a new version')
})

test('a place comes back when a booking stops holding it on its trip — and only then', () => {
  const on = (status: string, trip: number | { id: number } = 7) => ({ status, trip })
  // Cancellation, waiting list, deletion: trip 7 has a place again.
  assert.equal(tripWithFreedPlace(on('deposit'), on('cancelled')), 7)
  assert.equal(tripWithFreedPlace(on('new'), on('waitlist')), 7)
  assert.equal(tripWithFreedPlace(on('paid'), null), 7)
  // Moved to another trip: the OLD one has the place.
  assert.equal(tripWithFreedPlace(on('new'), on('new', 8)), 7)
  // Still holding it (status moves along the path, a populated trip): nothing.
  assert.equal(tripWithFreedPlace(on('new'), on('deposit', { id: 7 })), null)
  // It never held one: a new booking, a waiting-list entry deleted or promoted.
  assert.equal(tripWithFreedPlace(null, on('new')), null)
  assert.equal(tripWithFreedPlace(on('waitlist'), null), null)
  assert.equal(tripWithFreedPlace(on('waitlist'), on('new')), null)
  assert.equal(tripWithFreedPlace(on('cancelled'), on('cancelled')), null)
})

test('"Skąd o nas wiesz?": an answer off the list is no answer, never an error', () => {
  assert.equal(check({ source: 'instagram' }).values.source, 'instagram')
  assert.equal(check({}).values.source, '', 'not asked = no answer')
  for (const forged of ['tiktok', 'Instagram', ' google', '<b>']) {
    const { values, errors } = check({ source: forged })
    assert.equal(values.source, '', forged)
    assert.deepEqual(errors, {}, forged)
  }
  assert.equal(bookingSourceLabel('friend'), 'polecenie znajomych')
  assert.equal(bookingSourceLabel(null), '')
  assert.equal(bookingSourceLabel('gone-from-the-list'), '')
  // Every answer has a word for Agata and for the visitor in both languages.
  for (const source of BOOKING_SOURCES) {
    assert.ok(bookingSourceLabel(source), source)
    assert.ok(pl.booking.sources[source] && en.booking.sources[source], source)
  }
})

test('newsletter consent: its own clause and version, the policy link words in both languages', () => {
  const company = {
    name: 'Firma Testowa',
    street: 'ul. Długa 5',
    postalCode: '00-001',
    city: 'Kraków',
  }
  for (const lang of ['pl', 'en'] as const) {
    const text = newsletterConsentText(lang, company)
    assert.ok(text.includes(PRIVACY_LINK_TEXT[lang]), `${lang}: no link words`)
    assert.ok(text.includes('Firma Testowa, ul. Długa 5, 00-001 Kraków'), `${lang}: no controller`)
    assert.equal(
      newsletterConsentForStorage(lang, company),
      `[${NEWSLETTER_CONSENT_VERSION} ${lang}] ${text}`,
    )
    // Not the booking's acknowledgement: a separate, marketing consent.
    assert.notEqual(text, bookingConsentText(lang, company))
  }
})

test('the phone list: Poland first, the rest by code, each prefix once', () => {
  const [first, ...rest] = PHONE_PREFIXES.map(({ code }) => code)
  assert.equal(first, 'PL')
  assert.deepEqual(rest, [...rest].sort())
  // A list picks its choice by value: two rows with "+1" could not both be kept.
  const dials = PHONE_PREFIXES.map(({ dial }) => dial)
  assert.equal(new Set(dials).size, dials.length)
  assert.deepEqual(
    dials.filter((dial) => !/^\+[1-9]\d{0,2}$/.test(dial)),
    [],
  )
})
