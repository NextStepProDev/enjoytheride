import assert from 'node:assert/strict'
import { test } from 'node:test'

import { checkBooking } from '@/lib/bookingForm'

test('a booking with a link in the first name is refused on that field', () => {
  const form: Record<string, string> = {
    firstName: 'https://evil.example/zapisz',
    lastName: 'Nowak',
    email: 'anna@example.com',
    phone: '600 100 200',
    birthDate: '1980-05-01',
    street: 'Długa',
    houseNumber: '5',
    postalCode: '00-001',
    city: 'Warszawa',
    country: 'Polska',
    emergencyName: 'Piotr Nowak',
    emergencyPhone: '600 100 300',
    consent: 'on',
  }
  const { errors } = checkBooking((name) => form[name], '2027-06-01', false)
  assert.equal(errors.firstName, 'link')
})

test('a name with any domain ending is refused, not only the common ones', () => {
  for (const firstName of ['bank.fr', 'Wejdz na zly-adres.app', 'Anna.xyzabc']) {
    const { errors } = checkBooking(
      (name) => (name === 'firstName' ? firstName : ''),
      '2027-06-01',
      false,
    )
    assert.equal(errors.firstName, 'link', firstName)
  }
  for (const firstName of ['J.R. Nowak', 'St. John', 'Anna-Maria']) {
    const { errors } = checkBooking(
      (name) => (name === 'firstName' ? firstName : ''),
      '2027-06-01',
      false,
    )
    assert.equal(errors.firstName, undefined, firstName)
  }
})

test('a street written without a space after "ul." is an address, not a link', () => {
  const { errors } = checkBooking(
    (name) => (name === 'street' ? 'ul.Długa' : ''),
    '2027-06-01',
    false,
  )
  assert.equal(errors.street, undefined)
})

test('a company named after its website can be put on the invoice; other fields take any text', () => {
  const typed: Record<string, string> = {
    invoiceName: 'Allegro.pl Sp. z o.o.',
    companion: 'Ola (ola@example.com)',
    emergencyName: 'Jan, biuro.pl',
  }
  const { errors } = checkBooking((name) => typed[name] ?? '', '2027-06-01', false)
  for (const field of ['invoiceName', 'companion', 'emergencyName'] as const) {
    assert.equal(errors[field], undefined, field)
  }
})
