import { readFile } from 'node:fs/promises'
import path from 'node:path'

import sharp from 'sharp'

import type { Media } from '@/payload-types'

import { groundFor, INK, PICTURE } from './heroInk'

/**
 * How strong a gradient the heading on the first screen's photo needs behind it, in %
 * (`groundFor`, `lib/heroInk.ts`).
 *
 * Null when there is no photo or its file cannot be read: the page then lays
 * the full gradient, the one for any photo.
 */
export async function photoGround(
  media: Media | number | null | undefined,
): Promise<number | null> {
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
    return groundFor(photo, media.focalY ?? 50)
  } catch (error) {
    console.warn(`The first screen's photo gets the full gradient, ${name} cannot be read:`, error)
    return null
  }
}
