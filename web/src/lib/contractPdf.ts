import { readFile } from 'node:fs/promises'
import path from 'node:path'

import fontkit from '@pdf-lib/fontkit'
import { PDFDocument, rgb, type PDFFont, type PDFPage } from 'pdf-lib'

import { contractBlocks, DRAFT_NOTICE, type ContractData } from '@/lib/contract'
import { BRAND } from '@/lib/site'

/**
 * The contract as a PDF (A4) — the text from `contract.ts`, laid out with
 * Inter (OFL, `public/fonts/` with its licence — Polish letters need an
 * embedded font; PDF's standard fonts have none of them). From abcwspinania.
 *
 * Fonts are read from `process.cwd()`, not from the source tree: in the
 * standalone image the compiled code lives elsewhere (CLAUDE.md, rule 15).
 * The logo (Agata's own file, `public/logo/original-color.png`) heads the first page, at the
 * left, 110 pt wide.
 * The organiser's stamp and signature come from the panel ("Umowy",
 * `globals/ContractConfig.ts`) — never from the repository, which is public.
 */

const A4: [number, number] = [595.28, 841.89]
const MARGIN = 56
const SIZE = 10
const LEADING = 14
const INK = rgb(0.12, 0.12, 0.12)
const WARN = rgb(0.69, 0.18, 0.1)

/** The logo's width on the page, in points (≈ 39 mm). */
const LOGO_WIDTH = 110

let assets: Promise<[Uint8Array, Uint8Array, Uint8Array]> | null = null

function assetFiles() {
  assets ??= Promise.all([
    readFile(path.join(process.cwd(), 'public/fonts/Inter-Regular.ttf')),
    readFile(path.join(process.cwd(), 'public/fonts/Inter-Bold.ttf')),
    // A literal path, like the fonts': a variable makes Turbopack trace the
    // whole project into the server bundle (build warning, 18.12.2026).
    readFile(path.join(process.cwd(), 'public/logo/original-color.png')),
  ]).catch((error) => {
    assets = null
    throw error
  })
  return assets
}

/** Lines of `text` that fit in `width` at `size`, broken at spaces. */
function wrap(text: string, font: PDFFont, size: number, width: number): string[] {
  const lines: string[] = []
  let line = ''
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word
    if (font.widthOfTextAtSize(next, size) <= width || !line) line = next
    else {
      lines.push(line)
      line = word
    }
  }
  if (line) lines.push(line)
  return lines
}

export async function contractPdf(
  data: ContractData,
  signature: { bytes: Uint8Array; type: 'png' | 'jpg' } | null,
): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  doc.registerFontkit(fontkit)
  doc.setTitle(`Umowa o udział w imprezie turystycznej — ${data.trip.title}`)
  doc.setAuthor(BRAND)
  const [regularBytes, boldBytes, logoBytes] = await assetFiles()
  // Whole fonts, not subsets: fontkit's subsetting drops most of Inter's glyphs
  // (the text extracts fine, the page shows gaps — seen 22.10.2026).
  const regular = await doc.embedFont(regularBytes)
  const bold = await doc.embedFont(boldBytes)

  let page: PDFPage = doc.addPage(A4)
  let y = A4[1] - MARGIN
  const width = A4[0] - 2 * MARGIN

  const logo = await doc.embedPng(logoBytes)
  const logoHeight = (LOGO_WIDTH * logo.height) / logo.width
  page.drawImage(logo, { x: MARGIN, y: y - logoHeight, width: LOGO_WIDTH, height: logoHeight })
  y -= logoHeight + 18

  const room = (needed: number) => {
    if (y - needed >= MARGIN) return
    page = doc.addPage(A4)
    y = A4[1] - MARGIN
  }
  const lines = (text: string, font: PDFFont, x: number, maxWidth: number, size = SIZE) => {
    for (const line of wrap(text, font, size, maxWidth)) {
      room(LEADING)
      page.drawText(line, { x, y: y - size, size, font, color: INK })
      y -= LEADING
    }
  }

  for (const block of contractBlocks(data)) {
    switch (block.kind) {
      case 'title': {
        const size = 14
        room(20)
        const w = bold.widthOfTextAtSize(block.text, size)
        page.drawText(block.text, { x: (A4[0] - w) / 2, y: y - size, size, font: bold, color: INK })
        y -= 20
        break
      }
      case 'section': {
        y -= 6
        // A heading never ends a page: it takes its lead-in and first point along.
        room(LEADING * 6)
        const w = bold.widthOfTextAtSize(block.text, 11)
        page.drawText(block.text, {
          x: (A4[0] - w) / 2,
          y: y - 11,
          size: 11,
          font: bold,
          color: INK,
        })
        y -= LEADING + 2
        break
      }
      case 'draft': {
        y -= 4
        const text = wrap(block.text, bold, SIZE, width - 16)
        const height = text.length * LEADING + 10
        room(height)
        page.drawRectangle({
          x: MARGIN,
          y: y - height,
          width,
          height,
          borderColor: WARN,
          borderWidth: 1.5,
        })
        let lineY = y - 6
        for (const line of text) {
          page.drawText(line, {
            x: MARGIN + 8,
            y: lineY - SIZE,
            size: SIZE,
            font: bold,
            color: WARN,
          })
          lineY -= LEADING
        }
        y -= height + 8
        break
      }
      case 'paragraph':
        y -= 2
        lines(block.text, block.bold ? bold : regular, MARGIN, width)
        break
      case 'item': {
        room(LEADING)
        page.drawText(block.number, {
          x: MARGIN,
          y: y - SIZE,
          size: SIZE,
          font: regular,
          color: INK,
        })
        lines(block.text, regular, MARGIN + 18, width - 18)
        break
      }
      case 'signatures': {
        const boxHeight = 90
        y -= 24
        room(boxHeight + LEADING * 2)
        const left = MARGIN
        const right = A4[0] / 2 + 20
        page.drawText('Organizator', { x: left, y: y - SIZE, size: SIZE, font: bold, color: INK })
        page.drawText('Uczestnik', {
          x: right,
          y: y - SIZE,
          size: SIZE,
          font: bold,
          color: INK,
        })
        y -= LEADING + 4
        if (signature) {
          const image =
            signature.type === 'png'
              ? await doc.embedPng(signature.bytes)
              : await doc.embedJpg(signature.bytes)
          const scale = Math.min(200 / image.width, boxHeight / image.height)
          page.drawImage(image, {
            x: left,
            y: y - image.height * scale,
            width: image.width * scale,
            height: image.height * scale,
          })
        }
        const line = '. '.repeat(30).trim()
        page.drawText(line, {
          x: right,
          y: y - boxHeight + 10,
          size: SIZE,
          font: regular,
          color: INK,
        })
        y -= boxHeight
        break
      }
    }
  }
  // The draft mark on EVERY page: a page printed alone must not pass for a contract.
  for (const each of doc.getPages()) {
    const size = 8
    const w = bold.widthOfTextAtSize(DRAFT_NOTICE, size)
    each.drawText(DRAFT_NOTICE, {
      x: Math.max(MARGIN / 2, (A4[0] - w) / 2),
      y: MARGIN / 2,
      size,
      font: bold,
      color: WARN,
    })
  }
  return doc.save()
}
