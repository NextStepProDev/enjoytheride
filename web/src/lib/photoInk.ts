import { readFile } from 'node:fs/promises'
import path from 'node:path'

import sharp from 'sharp'

import type { Media } from '@/payload-types'

import { groundFor, INK, inkFor, PICTURE } from './heroInk'

/**
 * The ink a photo needs behind the menu (`lib/heroInk.ts`) as a tiny picture in the
 * page's own HTML: some 3 KB, laid over the photo with the same `cover` and
 * focal point. No request of its own, so the text never waits for it. With it, how
 * strong a gradient the heading needs behind it.
 *
 * Null when there is no photo or its file cannot be read: the page then lays
 * the full ink and gradient, the ones for any photo.
 */
export async function photoInk(
  media: Media | number | null | undefined,
): Promise<{ picture: string; ground: number } | null> {
  if (!media || typeof media === 'number') return null
  const name = media.sizes?.medium?.filename ?? media.filename
  if (!name) return null
  // By its stored name only, from the uploads (rule 13).
  const uploads = process.env.UPLOAD_DIR ?? path.resolve(process.cwd(), 'uploads')
  try {
    const { data, info } = await sharp(await readFile(path.join(uploads, path.basename(name))))
      .autoOrient()
      .resize(PICTURE, PICTURE, { fit: 'inside' })
      .flatten({ background: INK })
      .toColourspace('srgb')
      .raw()
      .toBuffer({ resolveWithObject: true })
    const photo = { width: info.width, height: info.height, data }
    const ink = inkFor(photo)
    const png = await sharp({
      create: { width: ink.width, height: ink.height, channels: 3, background: INK },
    })
      .joinChannel(Buffer.from(ink.data), {
        raw: { width: ink.width, height: ink.height, channels: 1 },
      })
      .png({ compressionLevel: 9 })
      .toBuffer()
    return {
      picture: `data:image/png;base64,${png.toString('base64')}`,
      ground: groundFor(photo, media.focalY ?? 50),
    }
  } catch (error) {
    console.warn(`The first screen's photo gets the full ink, ${name} cannot be read:`, error)
    return null
  }
}
