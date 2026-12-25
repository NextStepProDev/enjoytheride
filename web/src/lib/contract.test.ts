import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { test } from 'node:test'

import fontkit from '@pdf-lib/fontkit'
import {
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFName,
  PDFRawStream,
  PDFRef,
  decodePDFRawStream,
} from 'pdf-lib'

import { contractBlanks, contractBlocks, DRAFT_NOTICE, type ContractData } from '@/lib/contract'
import { contractPdf } from '@/lib/contractPdf'

/**
 * The contract skeleton (stage 3). The names fill in every Polish letter,
 * small and capital — a contract is a legal document only if each of them
 * reaches the page (checked against the embedded font, as in abcwspinania).
 */
const data: ContractData = {
  organiser: {
    name: 'Firma Testowa Źdźbło',
    street: 'ul. Długa 1',
    postalCode: '00-001',
    city: 'Warszawa',
    nip: '1234563218',
    regon: '123456785',
    tourismRegister: null,
  },
  participant: {
    firstName: 'Łucja',
    lastName: 'Żółć-Ćwiękała Ąę Ęż Ńina Óz Śląska',
    birthDate: '1990-03-01T12:00:00.000Z',
    street: 'ul. Źródlana 5/7',
    postalCode: '42-421',
    city: 'Rzędkowice',
    country: 'Polska',
    phone: '+48 600 100 200',
    email: 'lucja@example.com',
  },
  trip: {
    title: 'Istria — szosa nad Adriatykiem',
    startDate: '2027-05-02T22:00:00.000Z',
    endDate: '2027-05-09T22:00:00.000Z',
    url: 'https://enjoy-the-ride.eu/wyjazdy/istria',
  },
  price: 4990,
  extras: [],
  deposit: 1497,
  depositPercent: 30,
  bookedAt: '2027-01-15T10:00:00.000Z',
  termsVersion: 'wersja 3 z 10.01.2027',
}

const text = (d: ContractData) =>
  contractBlocks(d)
    .map((b) => ('text' in b ? b.text : '') + ('number' in b ? b.number : ''))
    .join('\n')

test('contract: the parties, the trip and the money come from the booking', () => {
  const all = text(data).replace(/\u00A0/g, ' ')
  assert.match(all, /zawarta 15\.01\.2027 r\./)
  assert.match(
    all,
    /Organizator: Firma Testowa Źdźbło, ul\. Długa 1, 00-001 Warszawa, NIP 1234563218/,
  )
  assert.match(
    all,
    /Uczestnik: Łucja Żółć-Ćwiękała .*, ur\. 01\.03\.1990, zam\. ul\. Źródlana 5\/7/,
  )
  assert.match(all, /„Istria — szosa nad Adriatykiem”/)
  assert.match(all, /Termin: 3–10 maja 2027/)
  assert.match(all, /Cena imprezy dla Uczestnika: 4 990 zł/)
  assert.match(all, /Zaliczka: 30% \(1 497 zł\), płatna.*Pozostała kwota: 3 493 zł/)
  assert.match(all, /Warunki Uczestnictwa w wersji: wersja 3 z 10\.01\.2027/)
  assert.equal(contractBlocks(data)[1]?.kind, 'draft')
})

test('contract: a booking from before the percent keeps its amount; no deposit, no word of one', () => {
  const read = (changes: Partial<ContractData>) =>
    text({ ...data, ...changes }).replace(/\u00A0/g, ' ')
  const old = read({ deposit: 1000, depositPercent: null })
  assert.match(old, /Zaliczka: 1 000 zł, płatna.*Pozostała kwota: 3 990 zł/)
  const none = read({ deposit: 0, depositPercent: 0 })
  assert.match(none, /Cena płatna w całości \[termin/)
  assert.doesNotMatch(none, /Zaliczka/)
  const whole = read({ deposit: 4990, depositPercent: 100 })
  assert.match(whole, /Zaliczka: 100% \(4 990 zł\), płatna/)
  assert.doesNotMatch(whole, /Pozostała/)
})

test('contract: the extras are named in the price, and only when there are some', () => {
  const extras = ['Rower: M — 600 zł', 'Odbiór z lotniska — bez dopłaty']
  assert.match(
    text({ ...data, price: 5590, extras }).replace(/\u00A0/g, ' '),
    /Uczestnika: 5 590 zł, w tym dodatki wybrane przez Uczestnika: Rower: M — 600 zł; Odbiór z lotniska — bez dopłaty\./,
  )
  assert.doesNotMatch(text(data), /dodatki/)
})

test('contract: what is missing is a visible blank, never an empty phrase', () => {
  const blanks = contractBlanks(contractBlocks({ ...data, termsVersion: null }))
  assert.ok(blanks.includes('[numer wpisu — do uzupełnienia]'))
  assert.ok(blanks.some((b) => b.includes('nie było opublikowanych Warunków')))
  const registered = contractBlanks(
    contractBlocks({ ...data, organiser: { ...data.organiser, tourismRegister: '123/2027' } }),
  )
  assert.ok(!registered.includes('[numer wpisu — do uzupełnienia]'))
  assert.match(
    text({ ...data, organiser: { ...data.organiser, tourismRegister: '123/2027' } }),
    /numerem 123\/2027\./,
  )
})

test('contract: a booking taken by phone opens with blanks for what is not known yet', () => {
  const none = { birthDate: '', street: '', postalCode: '', city: '', country: '', phone: '' }
  const read = text({ ...data, participant: { ...data.participant, ...none, email: null } })
  assert.match(
    read,
    /ur\. \[data urodzenia — do uzupełnienia\], zam\. \[ulica i numer — do uzupełnienia\], \[kod i miejscowość — do uzupełnienia\]; tel\. \[telefon — do uzupełnienia\]\./,
  )
  assert.match(text(data), /zam\. ul\. Źródlana 5\/7, 42-421 Rzędkowice, Polska; tel\. \+48 600/)
})

// --- the PDF ---------------------------------------------------------------------

const fontPath = (name: string) => path.join(process.cwd(), 'public/fonts', name)

/** A 1×1 PNG — the stamp and signature stand-in. */
const PNG = Uint8Array.from(
  Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAwS2OUAAAAABJRU5ErkJggg==',
    'base64',
  ),
)

async function embeddedFontSizes(bytes: Uint8Array): Promise<number[]> {
  const doc = await PDFDocument.load(bytes)
  const sizes: number[] = []
  for (const [, obj] of doc.context.enumerateIndirectObjects()) {
    if (!(obj instanceof PDFDict)) continue
    if (obj.get(PDFName.of('Type'))?.toString() !== '/FontDescriptor') continue
    const file = obj.get(PDFName.of('FontFile2'))
    const stream = file instanceof PDFRef ? doc.context.lookup(file) : file
    assert.ok(stream instanceof PDFRawStream, 'the font program is embedded')
    sizes.push(decodePDFRawStream(stream).decode().length)
  }
  return sizes.sort()
}

async function imageCount(bytes: Uint8Array): Promise<number> {
  const doc = await PDFDocument.load(bytes)
  let count = 0
  for (const [, obj] of doc.context.enumerateIndirectObjects()) {
    if (obj instanceof PDFRawStream && obj.dict.get(PDFName.of('Subtype'))?.toString() === '/Image')
      count++
  }
  return count
}

test('contract PDF: both fonts go in whole — a subset showed gaps on the page (abcwspinania)', async () => {
  const files = await Promise.all(
    ['Inter-Regular.ttf', 'Inter-Bold.ttf'].map(async (f) => (await readFile(fontPath(f))).length),
  )
  assert.deepEqual(await embeddedFontSizes(await contractPdf(data, null)), files.sort())
})

test('contract PDF: every character has a letter in the font — no empty boxes', async () => {
  const fonts = await Promise.all(
    ['Inter-Regular.ttf', 'Inter-Bold.ttf'].map(async (f) =>
      fontkit.create(await readFile(fontPath(f))),
    ),
  )
  const all = text(data) + DRAFT_NOTICE
  const absent = [...'ąćęłńóśźżĄĆĘŁŃÓŚŹŻ'].filter((ch) => !all.includes(ch))
  assert.deepEqual(absent, [], 'the test data lacks these letters')
  const missing = [...new Set(`${all}–.`)].filter(
    (ch) =>
      ch !== ' ' &&
      ch !== '\n' &&
      fonts.some((font) => !font.hasGlyphForCodePoint(ch.codePointAt(0)!)),
  )
  assert.deepEqual(missing, [])
})

test('contract PDF: the logo always, the signature when set; the draft mark on every page', async () => {
  const signed = await contractPdf(data, { bytes: PNG, type: 'png' })
  const unsigned = await contractPdf(data, null)
  // The logo is there either way (a PNG with transparency: the image and its
  // alpha mask); the signature adds one more.
  assert.ok((await imageCount(unsigned)) > 0, 'no logo')
  assert.equal((await imageCount(signed)) - (await imageCount(unsigned)), 1)
  const doc = await PDFDocument.load(unsigned)
  assert.equal(
    doc.getTitle(),
    'Umowa o udział w imprezie turystycznej — Istria — szosa nad Adriatykiem',
  )
  // A long contract: the draft mark — drawn at the foot, 28 pt from the
  // bottom — is in the content of EVERY page, not only the first.
  const long = await PDFDocument.load(
    await contractPdf(
      { ...data, trip: { ...data.trip, title: 'Bardzo długi tytuł '.repeat(200) } },
      null,
    ),
  )
  const pages = long.getPages()
  assert.ok(pages.length >= 2, `${pages.length} pages`)
  for (const [index, page] of pages.entries()) {
    const contents = page.node.Contents()
    const streams = contents instanceof PDFArray ? contents.asArray() : [contents]
    const ops = streams
      .map((ref) => (ref instanceof PDFRef ? long.context.lookup(ref) : ref))
      .filter((stream): stream is PDFRawStream => stream instanceof PDFRawStream)
      .map((stream) => Buffer.from(decodePDFRawStream(stream).decode()).toString('latin1'))
      .join('\n')
    assert.match(ops, / 28 Tm/, `page ${index + 1} has no draft mark`)
  }
})
