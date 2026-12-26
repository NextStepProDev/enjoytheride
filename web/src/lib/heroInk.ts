/**
 * How much ink the first screen's photo needs behind the menu, place by place.
 *
 * The text must read on ANY photo Agata uploads. One ink for all of them has to
 * be the one a white photo needs, and under it her roads, hills and woods
 * looked like dusk (24.12.2026). One per photo saved next to nothing: nearly
 * each of 32 had a single bright place under the text, which then darkened the
 * rest. So every place gets its own: a sky much, a wood hardly any, and none of
 * them stays lighter than a white photo does under the full ink.
 *
 * Pure: a small picture of the photo in, a smaller one of the ink out, in the
 * photo's own shape. Read and drawn in `lib/photoInk.ts`; WHERE the menu stands
 * is in `globals.css` (`.hero-scrim`). Behind the heading a gradient
 * rises from the bottom instead, as strong as `groundFor` says (26.12.2026).
 */

/** Row by row: the photo in RGB, three bytes a pixel; the ink's opacity, one byte a place. */
export interface Raster {
  width: number
  height: number
  data: Uint8Array
}

/** `--color-shade` (`globals.css`): neutral, so the photo keeps its own colours. */
export const INK = { r: 22, g: 22, b: 22 }
/** The longer side of the photo's small picture, px; so many of them, each way, make a place. */
export const PICTURE = 240
export const PLACE = 4
/** The lightest a place may stay, as a grey: `on-ink` text has 5:1 on it. */
const LIGHTEST = 103
/** Never less: under the letters a photo changes, a plain colour does not. */
const LEAST = 0.1

/** The grey (0–255) as light as a colour: a clear blue is lighter than its numbers look. */
function greyOf(r: number, g: number, b: number): number {
  const linear = (value: number) =>
    value <= 10.31 ? value / 255 / 12.92 : ((value / 255 + 0.055) / 1.055) ** 2.4
  const light = 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b)
  return 255 * (light <= 0.0031308 ? 12.92 * light : 1.055 * light ** (1 / 2.4) - 0.055)
}
const INK_GREY = greyOf(INK.r, INK.g, INK.b)

export function inkFor({ width, height, data }: Raster): Raster {
  const [columns, rows] = [Math.ceil(width / PLACE), Math.ceil(height / PLACE)]
  // Each place is as light as its lightest pixel: a white line on a road counts.
  const lightest = new Float32Array(columns * rows)
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const at = (y * width + x) * 3
      const place = Math.floor(y / PLACE) * columns + Math.floor(x / PLACE)
      const grey = greyOf(data[at]!, data[at + 1]!, data[at + 2]!)
      lightest[place] = Math.max(lightest[place]!, grey)
    }
  }
  const needed = lightest.map((grey) =>
    Math.max(LEAST, grey > LIGHTEST ? (grey - LIGHTEST) / (grey - INK_GREY) : 0),
  )

  // Smooth, so that nobody sees where the ink changes, and in no place less than
  // it needs: first the most of the places around each, then the mean of those.
  const around = (places: Float32Array, join: (near: number[]) => number) =>
    places.map((_, place) => {
      const [x, y] = [place % columns, Math.floor(place / columns)]
      const near: number[] = []
      for (let row = Math.max(0, y - 1); row <= Math.min(rows - 1, y + 1); row += 1) {
        for (let at = Math.max(0, x - 1); at <= Math.min(columns - 1, x + 1); at += 1) {
          near.push(places[row * columns + at]!)
        }
      }
      return join(near)
    })
  const most = around(needed, (near) => Math.max(...near))
  const ink = around(most, (near) => near.reduce((sum, one) => sum + one, 0) / near.length)
  return { width: columns, height: rows, data: Uint8Array.from(ink, (one) => Math.ceil(one * 255)) }
}

/** `--photo-ground` on a white photo, in %, and in `globals.css` when none can be read. */
export const FULL_GROUND = 80
/**
 * Never less: a patch is a mean, and the small text crosses its lightest line. On the
 * white line of the owner's road it has 4.5:1 from 63% on (measured 26.12.2026).
 */
export const LIGHT_GROUND = 64
/** The gradient's share behind the heading's first line, the least of it behind any text. */
export const AT_HEADING = 0.86
/** The lightest a ground may be under the sky words, as a grey: 3:1 (large text). */
const UNDER_SKY = 95

/**
 * How strong the gradient behind the heading is (26.12.2026). It is one for the whole
 * text, so it goes by the lightest PATCH, as large as a few words, where the text
 * can stand: below the upper third of what the window shows. That is the whole
 * height of the photo on a phone and, in a window twice as wide as high, a band of
 * it around the focal point (`focalY`, in %).
 */
export function groundFor({ width, height, data }: Raster, focalY = 50): number {
  const band = Math.min(1, width / height / 2)
  const from = Math.min(1 / 3, (focalY / 100) * (1 - band) + band / 3)
  const [across, down] = [Math.ceil(width / 3), Math.ceil(height / 8)]
  // Sums over everything above and to the left: any patch from its four corners.
  const sums = new Float64Array((width + 1) * (height + 1))
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const at = (y * width + x) * 3
      sums[(y + 1) * (width + 1) + x + 1] =
        greyOf(data[at]!, data[at + 1]!, data[at + 2]!) +
        sums[y * (width + 1) + x + 1]! +
        sums[(y + 1) * (width + 1) + x]! -
        sums[y * (width + 1) + x]!
    }
  }
  let grey = 0
  for (let top = Math.floor(height * from); top <= height - down; top += 1) {
    for (let left = 0; left <= width - across; left += 1) {
      const [a, b] = [top * (width + 1) + left, (top + down) * (width + 1) + left]
      const sum = sums[b + across]! - sums[b]! - sums[a + across]! + sums[a]!
      grey = Math.max(grey, sum / (across * down))
    }
  }
  const needed = grey > UNDER_SKY ? (grey - UNDER_SKY) / (grey - INK_GREY) / AT_HEADING : 0
  return Math.min(FULL_GROUND, Math.max(LIGHT_GROUND, Math.ceil(needed * 100)))
}
