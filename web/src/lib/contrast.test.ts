import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'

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
 * one. How much ink a photo gets: `heroInk.test.ts`; here is the full ink, for no
 * photo or one that cannot be read, and WHERE the ink lies. It is tied to the
 * TEXT, in rem: hung on the window's height (until 23.12.2026) it left the
 * heading on the bare photo in a low window. Only the ink is counted; the sky
 * words need the letters' shadow too, and that is measured from the pixels
 * (`CLAUDE.md`, "Design tokens").
 */
test('contrast: the ink behind the first screen’s text holds on a white photo', () => {
  const read = (file: string) => readFileSync(join(process.cwd(), 'src/components', file), 'utf8')
  const page = read('pages/HomePage.tsx')
  const full = Number(/--full: color-mix\([^)]*\) (\d+)%, transparent\)/.exec(css)?.[1]) / 100
  const channel = (at: number) =>
    Math.round(255 - (255 - parseInt(color('shade').slice(at, at + 2), 16)) * full)
  const behind = `#${[1, 3, 5].map((at) => channel(at).toString(16).padStart(2, '0')).join('')}`
  const ratio = contrast(color('on-ink'), behind)
  assert.ok(ratio >= 4.5, `the full ink: ${ratio.toFixed(2)}:1`)

  // All of it from above the heading down, on a phone and wide.
  const paddings = /"hero-ink"[^`]*`[^`]*\bpt-(\d+)[^`]*\bsm:pt-(\d+)/.exec(page)
  const inks = [...css.matchAll(/\.hero-ink \{([^}]*)\}/g)].map((match) => match[1]!)
  assert.ok(paddings && inks.length === 2, 'the ink behind the text, for a phone and wide')
  for (const [wide, ink] of inks.entries()) {
    const heading: number =
      Number(/margin-top: -([\d.]+)rem/.exec(ink)?.[1] ?? 0) + Number(paddings[wide + 1]) / 4
    const from = Number(/to bottom,[^;]*?#000 ([\d.]+)rem\)/.exec(ink)?.[1])
    assert.ok(from <= heading, `${wide ? 'wide' : 'phone'}: all of it from ${from}, not ${heading}`)
  }
  // And to the end of the heading's longest line: the frame's edge, its padding, the width.
  const end = /\.hero-ink\[data-photo\] \{\s*--end: ([^;]+);/.exec(css)?.[1]
  assert.equal(end, 'calc(max(0rem, 50% - 40rem) + 3rem + 56rem)')
  assert.match(inks[1]!, /to right,\s*#000 var\(--end, 100%\)/)
  assert.match(read('pageFrame.ts'), /'mx-auto w-full max-w-7xl px-5 sm:px-8 xl:px-12'/)
  assert.match(page, /<h1 className="[^"]*\bmax-w-4xl\b/)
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
