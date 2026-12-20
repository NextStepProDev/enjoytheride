/**
 * What counts as "filled in" for content Agata writes in the panel — pure, so
 * `node --test` covers it (`content.ts` pulls in Payload).
 *
 * Texts are localised with `fallback: false`, and array rows are shared
 * between the languages while their texts are not: a FAQ question added in
 * Polish exists in English as a row with empty fields until it is translated.
 * Such a row must not render as an empty heading, so pages keep only the
 * rows whose texts are there.
 */

interface LexicalNode {
  type?: string
  text?: string
  children?: LexicalNode[]
}

/** Nodes that show something without any text in them. */
const CONTENT_WITHOUT_TEXT = new Set(['upload', 'horizontalrule', 'relationship', 'block'])

function nodeHasContent(node: LexicalNode): boolean {
  if (node.type && CONTENT_WITHOUT_TEXT.has(node.type)) return true
  if (typeof node.text === 'string' && node.text.trim() !== '') return true
  return (node.children ?? []).some(nodeHasContent)
}

/**
 * Rich text with something in it. An editor the user cleared still stores a
 * root with one empty paragraph, which is not content.
 */
export function hasRichText(value: unknown): boolean {
  const root = (value as { root?: LexicalNode } | null | undefined)?.root
  return Boolean(root && nodeHasContent(root))
}

/** A plain text field with something in it. */
export function hasText(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== ''
}

/** The rows whose every listed field is filled in (text or rich text). */
export function filledRows<T>(rows: T[] | null | undefined, fields: (keyof T)[]): T[] {
  return (rows ?? []).filter((row) =>
    fields.every((field) => hasText(row[field]) || hasRichText(row[field])),
  )
}

/**
 * A profile address from the panel, only when it is a web address. The field
 * is plain text, and an `href` takes anything — `javascript:` included.
 */
export function webUrl(value: unknown): string | null {
  if (!hasText(value)) return null
  try {
    const url = new URL(value.trim())
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null
  } catch {
    return null
  }
}

/**
 * `object-position` from the photo's focal point (rule 22): a photo cropped
 * to a card's shape is cut around the point Agata set in the media library,
 * not silently from the centre. Payload's default point is the centre.
 */
export function focalPosition(media: { focalX?: number | null; focalY?: number | null }): string {
  const clamp = (value: number | null | undefined) =>
    typeof value === 'number' && Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : 50
  return `${clamp(media.focalX)}% ${clamp(media.focalY)}%`
}

/**
 * A "one item per line" textarea as a list: trimmed, empty lines dropped, a
 * leading "-", "–", "•" or "*" (pasted from a list) removed.
 */
export function textLines(value: unknown): string[] {
  if (!hasText(value)) return []
  return value
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*[-–•*]\s*/, '').trim())
    .filter(Boolean)
}

/** A block of a plain-text description: a paragraph, or a list of points. */
export type TextBlock = { kind: 'paragraph'; text: string } | { kind: 'list'; items: string[] }

/**
 * A plain textarea as paragraphs and lists, so Agata can write a reason's
 * points without a rich-text editor: a blank line starts a new paragraph,
 * and a line that starts with "-", "–", "•" or "*" and a space is a point
 * of a list (points in a row form one list; a marker alone is dropped).
 * Lines of one paragraph keep
 * their breaks (the page renders them `whitespace-pre-line`).
 */
export function textBlocks(value: unknown): TextBlock[] {
  if (!hasText(value)) return []
  const blocks: TextBlock[] = []
  let lines: string[] = []
  let items: string[] = []
  const flush = () => {
    if (lines.length) blocks.push({ kind: 'paragraph', text: lines.join('\n') })
    if (items.length) blocks.push({ kind: 'list', items })
    lines = []
    items = []
  }
  for (const raw of value.split(/\r?\n/)) {
    const line = raw.trim()
    const point = /^[-–•*](?:\s+(.*))?$/.exec(line)
    if (!line) {
      flush()
    } else if (point) {
      if (lines.length) flush()
      if (point[1]?.trim()) items.push(point[1].trim())
    } else {
      if (items.length) flush()
      lines.push(line)
    }
  }
  flush()
  return blocks
}
