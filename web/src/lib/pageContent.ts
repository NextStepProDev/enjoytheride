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
 * The contact page has nothing to show: no text from the panel, no e-mail or
 * phone, and no usable profile link. A profile alone is enough to show the
 * page — otherwise it would say "being prepared" and hide the very links.
 */
export function contactIsEmpty(
  content: unknown,
  site: {
    email?: string | null
    phone?: string | null
    instagram?: string | null
    facebook?: string | null
  },
): boolean {
  return (
    !hasRichText(content) &&
    !hasText(site.email) &&
    !hasText(site.phone) &&
    !webUrl(site.instagram) &&
    !webUrl(site.facebook)
  )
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
