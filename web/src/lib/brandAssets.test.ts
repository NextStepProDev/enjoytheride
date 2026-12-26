import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'

import sharp from 'sharp'

import { EMAIL_LOGO, LOGO, OG_IMAGE, OG_LOGO } from './brandAssets'

const served = (src: string) => readFileSync(join(process.cwd(), 'public', src))
const original = (file: string) => readFileSync(join(process.cwd(), '../design/logo', file))

// Agata's logo is not ours to change: not the letters, not the ground, not its margin.
test("logo: the site serves the owner's own files, byte for byte", () => {
  const files = {
    [LOGO.color.src]: 'svg/Color logo with background.svg',
    [LOGO.white.src]: 'svg/White logo - no background.svg',
    '/logo/original-color.png': 'png/Color logo with background.png',
  }
  for (const [src, file] of Object.entries(files)) {
    assert.ok(served(src).equals(original(file)), `${src} is not ${file}`)
  }
})

test('logo: its size is the file’s own, and the header adds nothing around it', () => {
  for (const { src, width, height } of Object.values(LOGO)) {
    const box = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(served(src).toString())!
    assert.deepEqual([width, height], [Math.round(+box[1]!), Math.round(+box[2]!)], src)
  }
  const header = readFileSync(join(process.cwd(), 'src/components/SiteHeader.tsx'), 'utf8')
  const link = /<Link\s+href=\{localePath\(lang\)\}\s+className="([^"]*)"/.exec(header)![1]!
  assert.doesNotMatch(link, /(^|[\s:])(bg|p|px|py|pt|pr|pb|pl|rounded)-/)
})

test('logo: the link preview holds her file whole, on white', async () => {
  const preview = sharp(served(OG_IMAGE.path)).removeAlpha()
  const { width, height } = await preview.metadata()
  assert.deepEqual([width, height], [OG_IMAGE.width, OG_IMAGE.height])
  const inside = await preview.clone().extract(OG_LOGO).raw().toBuffer()
  const hers = await sharp(original('png/Color logo with background.png'))
    .removeAlpha()
    .resize(OG_LOGO.width, OG_LOGO.height, { fit: 'fill' })
    .raw()
    .toBuffer()
  const off = inside.reduce((sum, value, i) => sum + Math.abs(value - hers[i]!), 0) / hers.length
  assert.ok(off < 1, `differs by ${off.toFixed(2)} a pixel`)
  const shape = (logo: { width: number; height: number }) => logo.width / logo.height
  for (const logo of [OG_LOGO, EMAIL_LOGO]) assert.ok(Math.abs(shape(logo) - 3171 / 2275) < 0.005)
  const edge = await preview
    .clone()
    .extract({ left: 0, top: 0, width: OG_LOGO.left, height: OG_IMAGE.height })
    .raw()
    .toBuffer()
  assert.ok(edge.every((value) => value === 255))
})

test('logo: emails already sent keep theirs', () => {
  assert.ok(served('/logo/email.png').length > 0)
})
