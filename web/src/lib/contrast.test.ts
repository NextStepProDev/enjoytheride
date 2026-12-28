import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'

import { AT_HEADING, FULL_GROUND } from './heroInk'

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
    ['button hover', WHITE, color('accent-mid')],
    ['links and accent text on the page', color('accent'), color('bg')],
    ['links on a card', color('accent'), color('surface')],
    ['accent-mid text', color('accent-mid'), color('bg')],
    ['accent-mid text on a card', color('accent-mid'), color('surface')],
    ['body text', color('ink'), color('bg')],
    ['secondary text', color('muted'), color('bg')],
    ['secondary text on a card', color('muted'), color('surface')],
    ['text on sky (`btn-sky`)', color('ink'), color('accent-light')],
    ['accent text on dark', color('accent-light'), color('ink')],
    ['light text on ink (the footer)', color('on-ink'), color('ink')],
    ['secondary light text on ink (the footer)', color('on-ink-muted'), color('ink')],
    ['light text on navy', color('on-ink'), color('accent')],
    ['secondary light text on navy', color('on-ink-muted'), color('accent')],
    ['badge "full"', WHITE, color('muted')],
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

/** Agata, 28.12.2026: the logo's colours and white, nothing else on the site. */
test('palette: only the logo’s two colours, their middle and tints with white', () => {
  const logo = readFileSync(join(process.cwd(), 'public/logo/gradient.svg'), 'utf8')
  const [navy, sky] = [...new Set(logo.match(/(?<=stop-color=")#[0-9a-f]{6}/g))]
  const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  const mix = (a: string, b: string, share: number) =>
    channels(a).map((c, i) => c * share + channels(b)[i]! * (1 - share))
  const allowed = [mix(navy!, sky!, 0.5)]
  for (let share = 0; share <= 100; share++)
    allowed.push(mix(navy!, WHITE, share / 100), mix(sky!, WHITE, share / 100))
  const outside = [...theme.matchAll(/--color-([\w-]+):\s*(#[0-9a-fA-F]{6})/g)]
    .filter(
      ([, , hex]) => !allowed.some((c) => channels(hex!).every((v, i) => Math.abs(v - c[i]!) <= 1)),
    )
    .map(([, name]) => name)
  // `shade` darkens photos, `danger` marks errors: the two told apart on purpose.
  assert.deepEqual(outside, ['shade', 'danger'])
  assert.deepEqual([color('ink'), color('accent'), color('sky')], [navy, navy, sky])
})

test('palette: emails and the browser’s bar repeat the tokens', () => {
  const file = (path: string) => readFileSync(join(process.cwd(), path), 'utf8')
  const tokens = new Set(theme.match(/#[0-9a-f]{6}/g))
  for (const path of [
    'src/lib/email/layout.ts',
    'src/app/manifest.ts',
    'src/app/(frontend)/[lang]/layout.tsx',
  ])
    for (const hex of file(path).match(/#[0-9a-f]{6}/g)!)
      assert.ok(hex === WHITE || tokens.has(hex), `${path}: ${hex}`)
})

test('contrast: sky is never a text colour on light — the reason it is decoration', () => {
  assert.ok(contrast(WHITE, color('sky')) < 4.5)
  assert.ok(contrast(color('sky'), color('bg')) < 4.5)
})

/**
 * The first screen's photo is Agata's, so its text must read even on a white
 * one: behind the heading, the line and the button a gradient rises from the
 * bottom (how strong: `heroInk.test.ts`). On a real photo measure from the pixels
 * (`CLAUDE.md`, "Design tokens").
 */
test('contrast: the first screen’s text holds on a white photo', () => {
  const page = readFileSync(join(process.cwd(), 'src/components/pages/HomePage.tsx'), 'utf8')
  const ground = /\.hero-ground \{([^}]*)\}/.exec(css)?.[1] ?? ''
  assert.match(ground, new RegExp(`opacity: var\\(--photo-ground, ${FULL_GROUND}%\\)`))
  assert.match(ground, /background: var\(--color-shade\)/)
  // From the text's first line down (its top padding) it is never less than this.
  const steps = [...ground.matchAll(/rgb\(0 0 0 \/ (\d+)%\) calc\(var\(--rise\) \* ([\d.]+)\)/g)]
  assert.equal(steps.length, 5)
  const [, share, at] = steps.at(-1)!
  assert.ok(Number(share) / 100 === AT_HEADING && Number(at) <= 1.05, `${share}% at ${at}`)
  assert.match(page, /\{photo && <div className="hero-ground" \/>\}/)
  // `--rise` is that padding: pt-24 on a phone, pt-44 from `sm`.
  assert.match(page, /pt-24 pb-6 [^"`]*sm:pt-44/)
  assert.deepEqual(css.match(/--rise: \d+rem/g), ['--rise: 6rem', '--rise: 11rem'])
})

test('contrast: a name on a finished trip’s photo holds on a white one', () => {
  const ink = /\.poster-ink \{([^}]*)\}/.exec(css)?.[1] ?? ''
  const weakest = Number(/(\d+)%, transparent\) calc\(100% - 3\.25rem\)/.exec(ink)?.[1]) / 100
  const channel = (at: number) =>
    Math.round(255 - (255 - parseInt(color('shade').slice(at, at + 2), 16)) * weakest)
  const behind = `#${[1, 3, 5].map((at) => channel(at).toString(16).padStart(2, '0')).join('')}`
  const ratio = contrast(WHITE, behind)
  assert.ok(ratio >= 4.5, `${ratio.toFixed(2)}:1`)
  // The ink is whole from above the first line: the text starts at `pt-14` (3.5rem).
  const card = readFileSync(join(process.cwd(), 'src/components/PastTrips.tsx'), 'utf8')
  assert.match(card, /poster-ink [^"]*\bpt-14\b/)
})
