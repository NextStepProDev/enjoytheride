import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  checkContact,
  CONTACT_MAX_LENGTH,
  MIN_MESSAGE_LENGTH,
  parseTopic,
  parseTripId,
} from '@/lib/contactForm'

const good: Record<string, string> = {
  name: '  Anna Kowalska ',
  email: ' Anna@Example.COM ',
  phone: '',
  topic: 'trip',
  trip: '12',
  message: 'Czy na Majorkę da się dojechać z własnym rowerem?',
  consent: 'on',
}
const read = (fields: Record<string, string>) => (name: string) => fields[name]

test('contact: a good message passes, trimmed, the email in lower case', () => {
  const { values, errors, tripId } = checkContact(read(good))
  assert.deepEqual(errors, {})
  assert.equal(values.name, 'Anna Kowalska')
  assert.equal(values.email, 'anna@example.com')
  assert.equal(tripId, 12)
})

test('contact: what is required, and the phone only when given', () => {
  const { errors } = checkContact(read({}))
  assert.deepEqual(errors, {
    name: 'required',
    email: 'required',
    message: 'required',
    consent: 'consent',
  })
  assert.equal(checkContact(read({ ...good, phone: '600 100 200' })).errors.phone, undefined)
  assert.equal(checkContact(read({ ...good, phone: 'dzwoń wieczorem' })).errors.phone, 'phone')
})

test('contact: a bad address, a message too short or too long', () => {
  assert.equal(checkContact(read({ ...good, email: 'anna@' })).errors.email, 'email')
  const short = 'x'.repeat(MIN_MESSAGE_LENGTH - 1)
  assert.equal(checkContact(read({ ...good, message: short })).errors.message, 'tooShort')
  const long = 'x'.repeat(CONTACT_MAX_LENGTH.message + 1)
  assert.equal(checkContact(read({ ...good, message: long })).errors.message, 'tooLong')
})

test('contact: the trip counts only with the topic "trip", and only as a real id', () => {
  assert.equal(checkContact(read({ ...good, topic: 'other' })).tripId, null)
  assert.equal(checkContact(read({ ...good, trip: '' })).tripId, null)
  for (const bad of ['0', '-3', '1.5', 'abc', '1e3', '9999999999']) {
    assert.equal(parseTripId(bad), null, bad)
  }
  assert.equal(parseTripId('7'), 7)
  // A topic off the list is no topic, never an error.
  assert.equal(parseTopic('promo'), '')
  assert.deepEqual(checkContact(read({ ...good, topic: 'promo' })).errors, {})
})

test('a contact name may carry a company: it goes to the owner only', () => {
  const values: Record<string, string> = {
    name: 'Anna, rowery.pl',
    email: 'anna@example.com',
    message: 'Czy jest jeszcze miejsce na wyjazd w czerwcu?',
    consent: 'on',
  }
  assert.equal(checkContact((name) => values[name]).errors.name, undefined)
})

test('contact: a web address is refused, with or without www; an email is not', () => {
  for (const message of [
    'see https://spam.example now',
    'wejdź na WWW.spam.example teraz',
    'wejdź na spam.com teraz',
  ]) {
    assert.equal(checkContact(read({ ...good, message })).errors.message, 'link', message)
  }
  assert.equal(checkContact(read({ ...good, name: 'www.spam.example' })).errors.name, 'link')
  const fine = 'Piszcie na jan@wp.pl, mam własny rower'
  assert.deepEqual(checkContact(read({ ...good, message: fine })).errors, {})
})
