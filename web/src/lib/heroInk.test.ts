import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'

import { AT_HEADING, FULL_GROUND, groundFor, INK, LIGHT_GROUND, type Raster } from './heroInk'

const css = readFileSync(join(process.cwd(), 'src/app/(frontend)/globals.css'), 'utf8')
type Colour = [number, number, number]
const token = (name: string): Colour => {
  const hex = new RegExp(`--color-${name}:\\s*#([0-9a-f]{6})`, 'i').exec(css)![1]!
  return [0, 2, 4].map((at) => parseInt(hex.slice(at, at + 2), 16)) as Colour
}

const luminance = (colour: Colour) => {
  const [r, g, b] = colour.map((value) => {
    const c = value / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }) as Colour
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const picture = (width: number, height: number, at: (x: number, y: number) => Colour): Raster => ({
  width,
  height,
  data: Uint8Array.from(
    Array.from({ length: width * height }, (_, i) => at(i % width, Math.floor(i / width))).flat(),
  ),
})
const plain = (grey: number) => picture(40, 40, () => [grey, grey, grey])

// Agata, 25.12.2026: with the site's navy `ink` her photo turned blue.
test('ink: it is `shade`, with no hue of its own', () => {
  assert.deepEqual([INK.r, INK.g, INK.b], token('shade'))
  assert.ok(INK.r === INK.g && INK.g === INK.b)
})

test('ground: as light as the photo lets it be, the full one on white', () => {
  assert.equal(groundFor(plain(255)), FULL_GROUND)
  for (const grey of [0, 60, 125, 175]) assert.equal(groundFor(plain(grey)), LIGHT_GROUND)
  const [pale, paler] = [groundFor(plain(220)), groundFor(plain(235))]
  assert.ok(LIGHT_GROUND < pale && pale < paler && paler < FULL_GROUND, `${pale}, ${paler}`)
  assert.equal(groundFor(picture(3, 2, () => [255, 255, 255])), FULL_GROUND, 'a tiny photo')
})

test('ground: the sky words and the small text hold on a plain photo of any grey', () => {
  const [sky, small] = [luminance(token('accent-light')), luminance(token('on-ink'))]
  for (let grey = 0; grey <= 255; grey += 1) {
    const ink = (groundFor(plain(grey)) / 100) * AT_HEADING
    const behind = luminance([0, 1, 2].map(() => grey * (1 - ink) + INK.r * ink) as Colour) + 0.05
    assert.ok((sky + 0.05) / behind >= 3, `sky words on ${grey}`)
    assert.ok((small + 0.05) / behind >= 4.5, `small text on ${grey}`)
  }
})

test('ground: a bright sky or a line on the road does not count, a white patch does', () => {
  const on = (white: (x: number, y: number) => boolean) =>
    groundFor(picture(180, 120, (x, y) => (white(x, y) ? [255, 255, 255] : [70, 70, 70])))
  assert.equal(
    on((_, y) => y < 28),
    LIGHT_GROUND,
  ) // the sky, above the text
  assert.equal(
    on((_, y) => y === 90),
    LIGHT_GROUND,
  )
  assert.equal(
    on((x, y) => x < 80 && y > 75 && y < 105),
    FULL_GROUND,
  )
})

test('ground: a tall photo framed at its top puts the text on the sky', () => {
  // A wide window then shows only the upper part: the words stand above its third.
  const photo = picture(90, 120, (_, y) => (y < 40 ? [255, 255, 255] : [70, 70, 70]))
  assert.equal(groundFor(photo, 0), FULL_GROUND)
  assert.equal(groundFor(photo, 100), LIGHT_GROUND)
})

test('ground: a few pale stones do not make a light patch', () => {
  // One place in six white: counted like the ink, by the lightest, it was a white wall.
  const stones = picture(180, 120, (x, y) =>
    x % 12 < 4 && y % 8 < 4 ? [255, 255, 255] : [110, 110, 110],
  )
  assert.equal(groundFor(stones), LIGHT_GROUND)
})
