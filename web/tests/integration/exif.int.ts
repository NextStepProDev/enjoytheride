import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'

import { cleanup, payload, tag, test } from './harness'

/**
 * A photo from a phone carries its metadata (the camera, the GPS position).
 * The original is what `/api/media/file/…` serves publicly, so the upload
 * must re-save it without that metadata (`collections/Media.ts`,
 * `resizeOptions`; audit, 22.12.2026).
 */
test('uploads: the public original keeps no camera or GPS metadata', async () => {
  const marker = `ETRCAM${tag}`
  const data = await sharp({
    create: { width: 3000, height: 2000, channels: 3, background: { r: 90, g: 120, b: 80 } },
  })
    .withExif({ IFD0: { Make: marker, Model: 'PHONE-TEST' } })
    .jpeg()
    .toBuffer()
  assert.ok(data.includes(Buffer.from(marker)), 'the test photo carries the marker')

  const media = await payload.create({
    collection: 'media',
    data: { alt: `exif ${tag}` },
    file: { data, mimetype: 'image/jpeg', name: `${tag}-exif.jpg`, size: data.length },
    overrideAccess: true,
  })
  cleanup(() => payload.delete({ collection: 'media', id: media.id, overrideAccess: true }))

  const dir = process.env.UPLOAD_DIR ?? path.resolve(process.cwd(), 'uploads')
  const stored = await readFile(path.join(dir, media.filename ?? ''))
  assert.ok(!stored.includes(Buffer.from(marker)), 'the stored original still names the camera')
  assert.equal((await sharp(stored).metadata()).exif, undefined, 'EXIF block survived')
  // Resized to the web size, not stretched or cut: the long side is 2400 px.
  const meta = await sharp(stored).metadata()
  assert.equal(meta.width, 2400)
  assert.equal(meta.height, 1600)
})
