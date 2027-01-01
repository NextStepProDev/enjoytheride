import assert from 'node:assert/strict'
import { test } from 'node:test'

import { hasWebAddress } from '@/lib/webAddress'

test('a web address is found, with or without https:// and www.', () => {
  for (const text of [
    'see https://spam.example',
    'HTTP://x.y',
    'wejdź na WWW.spam.example',
    'wejdź na spam.com',
    'SPAM.COM',
    'super-oferta.xyz, polecam',
    'Zobacz...spam.pl.',
    'sklep.spam.co.uk/promo',
    'pisz: t.me/promo',
    'bit.ly/3abc',
    'żółw.pl',
    'jan@wp.pl i spam.com',
  ])
    assert.ok(hasWebAddress(text), text)
})

test('ordinary writing and an e-mail address are not a web address', () => {
  for (const text of [
    'Piszcie na jan@wp.pl. Pozdrawiam',
    'jan.kowalski@poczta.firma.com.pl',
    'firma.pl@gmail.com',
    'jan@wp.pl/anna@wp.pl, jan@wp.pl/600100200',
    'Dzień dobry.Chciałbym zapytać',
    'dzień dobry.chciałbym zapytać',
    'Dziękuję.Info o kursie mam',
    'Interesuje mnie m.in. kurs, np. w sobotę',
    'Wiem.to wszystko. Daj znać.no i tyle',
    'Sp. z o.o., godz. 17.30, 12.05.2027, ok. 1.5 h',
    'Mam 5 lat/2 dzieci, pn.-pt. itd.',
  ])
    assert.ok(!hasWebAddress(text), text)
})
