import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

import { inTitleFace } from './titleFace'
import { titleFontResponse } from './titleFont'

test('title face: only a title it has every letter of', () => {
  for (const title of ['Wyjazdy', 'Dlaczego z\u00a0nami?', 'FAQ', 'Majorka — Serra', 'Góry!', ''])
    assert.ok(inTitleFace(title), title)
  for (const letter of 'ąćęłńśźżĄĆĘŁŃŚŹŻ„…{|}~¶') assert.ok(!inTitleFace(`Trasa ${letter}`), letter)
})

test('title font: served from the uploads, a plain 404 without it', async () => {
  const uploads = mkdtempSync(join(tmpdir(), 'title-font-'))
  try {
    const missing = await titleFontResponse(uploads)
    assert.equal(missing.status, 404)
    assert.equal(missing.headers.get('cache-control'), 'no-store')
    mkdirSync(join(uploads, 'fonts'))
    writeFileSync(join(uploads, 'fonts', 'twigs.woff2'), 'wOF2')
    const served = await titleFontResponse(uploads)
    assert.equal(served.status, 200)
    assert.equal(served.headers.get('content-type'), 'font/woff2')
    assert.equal(served.headers.get('cross-origin-resource-policy'), 'same-origin')
    assert.equal(await served.text(), 'wOF2')
  } finally {
    rmSync(uploads, { recursive: true })
  }
})

// Its licence forbids sharing the file, and the repository is public. Every font in it is
// named here, so the file does not slip in under another name either.
test('title font: the file is not in the repository', () => {
  const files = execFileSync('git', ['ls-files', '-co', '--exclude-standard', ':/'], {
    encoding: 'utf8',
  })
  const fonts = files.split('\n').filter((file) => /\.(woff2?|otf|ttf|eot|zip)"?$/i.test(file))
  assert.deepEqual(fonts.map((file) => file.split('/').pop()).sort(), [
    'Inter-Bold.ttf',
    'Inter-Regular.ttf',
  ])
})
