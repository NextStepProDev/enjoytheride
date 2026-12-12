import test from 'node:test'
import assert from 'node:assert/strict'

import { localePath } from '@/i18n/config'
import { resolveLocaleRoute } from '@/i18n/routing'

test('Polish addresses have no prefix — rewritten to the [lang] segment', () => {
  assert.deepEqual(resolveLocaleRoute('/'), { action: 'rewrite', pathname: '/pl' })
  assert.deepEqual(resolveLocaleRoute('/kontakt'), { action: 'rewrite', pathname: '/pl/kontakt' })
})

test('English addresses are served as they are', () => {
  assert.deepEqual(resolveLocaleRoute('/en'), { action: 'next' })
  assert.deepEqual(resolveLocaleRoute('/en/contact'), { action: 'next' })
})

test('an explicit /pl prefix redirects to the address without it — one address per page', () => {
  assert.deepEqual(resolveLocaleRoute('/pl'), { action: 'redirect', pathname: '/' })
  assert.deepEqual(resolveLocaleRoute('/pl/kontakt'), { action: 'redirect', pathname: '/kontakt' })
})

test('a path merely starting with a language code is not that language', () => {
  assert.deepEqual(resolveLocaleRoute('/english'), {
    action: 'rewrite',
    pathname: '/pl/english',
  })
  assert.deepEqual(resolveLocaleRoute('/plany'), { action: 'rewrite', pathname: '/pl/plany' })
})

test('localePath builds the public address in each language', () => {
  assert.equal(localePath('pl'), '/')
  assert.equal(localePath('pl', '/kontakt'), '/kontakt')
  assert.equal(localePath('en'), '/en')
  assert.equal(localePath('en', '/contact'), '/en/contact')
  assert.equal(localePath('en', 'contact'), '/en/contact')
})
