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
 * is in `globals.css` (`.hero-scrim`). The heading and its line have a halo
 * around the letters instead, as strong as `haloFor` says (26.12.2026).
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

/** Each place is as light as its lightest pixel: a white line on a road counts. */
function placesOf({ width, height, data }: Raster) {
  const [columns, rows] = [Math.ceil(width / PLACE), Math.ceil(height / PLACE)]
  const lightest = new Float32Array(columns * rows)
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const at = (y * width + x) * 3
      const place = Math.floor(y / PLACE) * columns + Math.floor(x / PLACE)
      const grey = greyOf(data[at]!, data[at + 1]!, data[at + 2]!)
      lightest[place] = Math.max(lightest[place]!, grey)
    }
  }
  return { columns, rows, lightest }
}

export function inkFor(photo: Raster): Raster {
  const { columns, rows, lightest } = placesOf(photo)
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

/** How strong the halo around the letters is, in %: `--halo-heading` and so on. */
export interface Halo {
  heading: number
  /** The sky words: darker than white, so they need more. */
  accent: number
  text: number
}
/** On a white photo, and the one in `globals.css` when no photo can be read. */
export const FULL_HALO: Halo = { heading: 55, accent: 70, text: 80 }
/** Up to `PALE`, a light grey, this much is enough (measured from the pixels, 26.12.2026). */
export const LIGHT_HALO: Halo = { heading: 35, accent: 45, text: 55 }
const PALE = 180

/**
 * The halo around the heading and the line under it (26.12.2026): the full one
 * looked artificial on a photo that does not need it. A shadow is one for the
 * whole text, so it goes by the lightest PATCH, as large as a few words, where
 * the text can stand: below the upper third of what the window shows. That is the
 * whole height of the photo on a phone and, in a window twice as wide as high, a
 * band of it around the focal point (`focalY`, in %). A patch is as light as its
 * places are on average: a line on a road or a few pale stones do not make one.
 */
export function haloFor(photo: Raster, focalY = 50): Halo {
  const { columns, rows, lightest } = placesOf(photo)
  const band = Math.min(1, photo.width / photo.height / 2)
  const from = Math.min(1 / 3, (focalY / 100) * (1 - band) + band / 3)
  const [across, down] = [Math.ceil(columns / 3), Math.ceil(rows / 8)]
  let grey = 0
  for (let top = Math.floor(rows * from); top <= rows - down; top += 1) {
    for (let left = 0; left <= columns - across; left += 1) {
      let sum = 0
      for (let y = top; y < top + down; y += 1) {
        for (let x = left; x < left + across; x += 1) sum += lightest[y * columns + x]!
      }
      grey = Math.max(grey, sum / (across * down))
    }
  }
  const share = Math.min(1, Math.max(0, (grey - PALE) / (255 - PALE)))
  const at = (part: keyof Halo) =>
    Math.ceil(LIGHT_HALO[part] + (FULL_HALO[part] - LIGHT_HALO[part]) * share)
  return { heading: at('heading'), accent: at('accent'), text: at('text') }
}
