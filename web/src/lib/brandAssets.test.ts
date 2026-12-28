import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'

import sharp from 'sharp'

import { EMAIL_LOGO, LOGO, LOGO_WHITE, OG_IMAGE, OG_LOGO } from './brandAssets'

const served = (src: string) => readFileSync(join(process.cwd(), 'public', src))
const original = (file: string) => readFileSync(join(process.cwd(), '../design/logo', file))

// Agata's logo is not ours to change: not the letters, not the ground, not its margin.
test("logo: the site serves the owner's own files, byte for byte", () => {
  const files = {
    [LOGO.src]: 'svg/Color logo with background.svg',
    [LOGO_WHITE.src]: 'svg/White logo - no background.svg',
    '/logo/gradient-icon-180.png': 'Favicons/iPhone.png',
    '/logo/gradient-icon-196.png': 'Favicons/Android.png',
    '../src/app/apple-icon.png': 'Favicons/iPhone.png',
    '../src/app/icon.png': 'Favicons/Browser.png',
    [EMAIL_LOGO.path]: 'png/Color logo with background.png',
  }
  for (const [src, file] of Object.entries(files)) {
    assert.ok(served(src).equals(original(file)), `${src} is not ${file}`)
  }
})

test('logo: its size is the file’s own, and the header adds nothing around it', () => {
  for (const logo of [LOGO, LOGO_WHITE]) {
    const box = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(served(logo.src).toString())!
    assert.deepEqual([logo.width, logo.height], [Math.round(+box[1]!), Math.round(+box[2]!)])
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
  for (const logo of [OG_LOGO, EMAIL_LOGO]) assert.ok(Math.abs(shape(logo) - 3171 / 1691) < 0.01)
  const edge = await preview
    .clone()
    .extract({ left: 0, top: 0, width: OG_LOGO.left, height: OG_IMAGE.height })
    .raw()
    .toBuffer()
  assert.ok(edge.every((value) => value === 255))
})

// Agata, 28.12.2026: the gradient everywhere, white letters on navy in the footer.
test('logo: the gradient in the header and the panel, the white one only in the footer', () => {
  const shown = {
    'SiteHeader.tsx': 'LOGO',
    'SiteFooter.tsx': 'LOGO_WHITE',
    'admin/BrandGraphics.tsx': 'LOGO',
  }
  for (const [file, logo] of Object.entries(shown)) {
    const page = readFileSync(join(process.cwd(), 'src/components', file), 'utf8')
    assert.deepEqual(page.match(/(?<=src=\{)LOGO\w*(?=\.src\})/g), [logo], file)
  }
})

test('logo: emails already sent keep theirs', () => {
  for (const file of ['email.png', 'original-color.png']) assert.ok(served(`/logo/${file}`).length)
})
