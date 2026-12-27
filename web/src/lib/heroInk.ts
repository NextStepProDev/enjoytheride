/**
 * How much ink the first screen's photo needs behind its text: a gradient that rises
 * from the bottom (`.hero-ground` in `globals.css`), one for the whole text.
 *
 * The text must read on ANY photo Agata uploads. One ink for all of them has to
 * be the one a white photo needs, and under it her roads, hills and woods
 * looked like dusk (24.12.2026).
 *
 * Pure: a small picture of the photo in, a number out. Read in `lib/photoGround.ts`.
 */

/** Row by row: the photo in RGB, three bytes a pixel. */
export interface Raster {
  width: number
  height: number
  data: Uint8Array
}

/** `--color-shade` (`globals.css`): neutral, so the photo keeps its own colours. */
export const INK = { r: 22, g: 22, b: 22 }
/** The longer side of the photo's small picture, px. */
export const PICTURE = 240

/** The grey (0–255) as light as a colour: a clear blue is lighter than its numbers look. */
function greyOf(r: number, g: number, b: number): number {
  const linear = (value: number) =>
    value <= 10.31 ? value / 255 / 12.92 : ((value / 255 + 0.055) / 1.055) ** 2.4
  const light = 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b)
  return 255 * (light <= 0.0031308 ? 12.92 * light : 1.055 * light ** (1 / 2.4) - 0.055)
}
const INK_GREY = greyOf(INK.r, INK.g, INK.b)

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
