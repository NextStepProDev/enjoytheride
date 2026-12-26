import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'

import { FULL_HALO } from './heroInk'

/**
 * The palette's contrast, read from the `@theme` block of `globals.css` —
 * the one place colours live. A new accent (or a new logo) changes that
 * block; this test says at once whether text stays readable (WCAG AA:
 * 4.5:1 for text). Pairs are what the components actually put together.
 */

const css = readFileSync(join(process.cwd(), 'src/app/(frontend)/globals.css'), 'utf8')
const theme = css.slice(css.indexOf('@theme {'), css.indexOf('}', css.indexOf('@theme {')))
const color = (name: string): string => {
  const match = new RegExp(`--color-${name}:\\s*(#[0-9a-fA-F]{6})`).exec(theme)
  assert.ok(match, `--color-${name} is missing from @theme`)
  return match[1]!
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi! + 0.05) / (lo! + 0.05)
}

const WHITE = '#ffffff'

test('contrast: the formula matches known values', () => {
  assert.equal(contrast('#000000', WHITE).toFixed(1), '21.0')
  assert.equal(contrast(WHITE, WHITE), 1)
})

test('contrast: every text colour on its background reaches 4.5:1', () => {
  const pairs: [string, string, string][] = [
    // [what, text, background]
    ['button text', WHITE, color('accent')],
    ['button hover', WHITE, color('accent-dark')],
    ['links and accent text on the page', color('accent'), color('bg')],
    ['links on a card', color('accent'), color('surface')],
    ['accent-dark text', color('accent-dark'), color('bg')],
    ['body text', color('ink'), color('bg')],
    ['secondary text', color('muted'), color('bg')],
    ['secondary text on a card', color('muted'), color('surface')],
    ['text on sky (`btn-sky`)', color('ink'), color('sky')],
    ['accent text on dark', color('accent-light'), color('ink')],
    ['light text on ink (the footer)', color('on-ink'), color('ink')],
    ['secondary light text on ink (the footer)', color('on-ink-muted'), color('ink')],
    ['light text on navy', color('on-ink'), color('accent')],
    ['secondary light text on navy', color('on-ink-muted'), color('accent')],
    ['badge "full"', color('bg'), color('ink')],
    // Errors (19.12.2026): the form's messages under a field (the page, a card,
    // and the white of the inputs) and the summary box above the form.
    ['error text on the page', color('danger'), color('bg')],
    ['error text on a card', color('danger'), color('surface')],
    ['error text on white (inputs)', color('danger'), WHITE],
  ]
  for (const [what, text, background] of pairs) {
    const ratio = contrast(text, background)
    assert.ok(ratio >= 4.5, `${what}: ${ratio.toFixed(2)}:1 (${text} on ${background})`)
  }
})

test('contrast: sky is never a text colour on light — the reason it is decoration', () => {
  assert.ok(contrast(WHITE, color('sky')) < 4.5)
  assert.ok(contrast(color('sky'), color('bg')) < 4.5)
})

/**
 * The first screen's photo is Agata's, so its text must read even on a white
 * one. Behind the menu lies ink (how much a photo gets: `heroInk.test.ts`; here
 * the full one); the heading and the line under it have a halo around their
 * letters. What a halo gives can only be measured from the pixels (`CLAUDE.md`,
 * "Design tokens"): on white, 26.12.2026, the sky words had 3.5:1 of the 3 they
 * need and the line 4.9:1 of 4.5. Weaker than here = measure again.
 */
test('contrast: the first screen’s text holds on a white photo', () => {
  const page = readFileSync(join(process.cwd(), 'src/components/pages/HomePage.tsx'), 'utf8')
  const full = Number(/--full: color-mix\([^)]*\) (\d+)%, transparent\)/.exec(css)?.[1]) / 100
  const channel = (at: number) =>
    Math.round(255 - (255 - parseInt(color('shade').slice(at, at + 2), 16)) * full)
  const behind = `#${[1, 3, 5].map((at) => channel(at).toString(16).padStart(2, '0')).join('')}`
  const ratio = contrast(color('on-ink'), behind)
  assert.ok(ratio >= 4.5, `the full ink: ${ratio.toFixed(2)}:1`)

  for (const [name, least] of [
    ['on-photo-heading', FULL_HALO.heading],
    ['on-photo-accent', FULL_HALO.accent],
    ['on-photo-text', FULL_HALO.text],
  ] as const) {
    const halo = new RegExp(`@utility ${name} \\{([^}]*)\\}`).exec(css)?.[1] ?? ''
    const share = Number(
      /--halo: color-mix\(.*var\(--halo-\w+, (\d+)%\), transparent\)/.exec(halo)?.[1],
    )
    assert.ok(share === least, `${name}: ${share}%`)
    assert.ok(halo.match(/var\(--halo\)/g)!.length >= 3, `${name}: a layer is gone`)
  }
  assert.match(page, /<h1 className="on-photo-heading /)
  assert.match(page, /<span className="on-photo-accent /)
  assert.match(page, /<p className="on-photo-text /)
})

test('contrast: a name on a finished trip’s photo holds on a white one', () => {
  const ink = /\.poster-ink \{([^}]*)\}/.exec(css)?.[1] ?? ''
  const weakest = Number(/(\d+)%, transparent\) calc\(100% - 3\.25rem\)/.exec(ink)?.[1]) / 100
  const channel = (at: number) =>
    Math.round(255 - (255 - parseInt(color('ink').slice(at, at + 2), 16)) * weakest)
  const behind = `#${[1, 3, 5].map((at) => channel(at).toString(16).padStart(2, '0')).join('')}`
  const ratio = contrast(WHITE, behind)
  assert.ok(ratio >= 4.5, `${ratio.toFixed(2)}:1`)
  // The ink is whole from above the first line: the text starts at `pt-14` (3.5rem).
  const card = readFileSync(join(process.cwd(), 'src/components/PastTrips.tsx'), 'utf8')
  assert.match(card, /poster-ink [^"]*\bpt-14\b/)
})
