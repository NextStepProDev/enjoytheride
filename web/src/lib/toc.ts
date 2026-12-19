/**
 * The table of contents of a long document (the privacy policy, Agata's
 * three documents): one entry per section heading (`<h2>`), each linking to
 * the heading's `id`. Pure — tested under `node --test`.
 *
 * Ids come from the heading's words, without its number ("3. Jakie dane…"
 * → `jakie-dane…`, "§ 4. Odstąpienie" → `odstapienie`): a section added
 * above must not change every link below it.
 * Two equal headings get `-2`, `-3` (skipping any id already taken) — an
 * `id` is unique on the page.
 */

import { cloneElement, isValidElement, type ReactElement } from 'react'

export interface TocEntry {
  id: string
  label: string
}

const POLISH: Record<string, string> = { ł: 'l', Ł: 'l' }

/** A heading's words as an `id`: no number, no diacritics, lowercase, dashes. */
export function headingId(text: string): string {
  const slug = text
    // "3. ", "§ 4. ", "1.2 " — a document's numbering, however deep.
    .replace(/^[\s§]*(\d+(\.\d+)*\.?\s+)+/, '')
    .replace(/[łŁ]/g, (ch) => POLISH[ch]!)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/, '')
  return slug || 'sekcja'
}

/** Entries for headings in page order, every `id` unique. Empty headings are skipped. */
export function tocEntries(headings: string[]): TocEntry[] {
  const used = new Set<string>()
  return headings
    .map((label) => label.trim())
    .filter(Boolean)
    .map((label) => {
      const base = headingId(label)
      let id = base
      // "Opłaty 2" is `oplaty-2` by its own words: a suffix skips ids in use.
      for (let n = 2; used.has(id); n++) id = `${base}-${n}`
      used.add(id)
      return { id, label }
    })
}

/** The shape of the editor's JSON this needs (Lexical). */
interface LexicalNode {
  type?: string
  tag?: string
  text?: string
  children?: LexicalNode[]
}

function textOf(node: LexicalNode): string {
  if (typeof node.text === 'string') return node.text
  return (node.children ?? []).map(textOf).join('')
}

/**
 * The panel's rich text: its top-level `h2` headings with their entries.
 * The map's keys are the editor's own node objects, so the renderer finds
 * each heading's `id` by identity (`lib/richTextConverters.ts`).
 */
export function richTextToc(data: unknown): { entries: TocEntry[]; ids: Map<object, string> } {
  const root = (data as { root?: LexicalNode } | null)?.root
  const headings = (root?.children ?? []).filter(
    (node) => node.type === 'heading' && node.tag === 'h2' && textOf(node).trim(),
  )
  const entries = tocEntries(headings.map(textOf))
  return { entries, ids: new Map(headings.map((node, i) => [node, entries[i]!.id])) }
}

/**
 * A heading element the renderer made, with its `id` added when the heading
 * has one (`richTextToc`); anything else unchanged.
 */
export function withHeadingId(element: unknown, node: unknown, ids: Map<object, string>): unknown {
  const id = node && typeof node === 'object' ? ids.get(node) : undefined
  return id && isValidElement(element)
    ? cloneElement(element as ReactElement<{ id?: string }>, { id })
    : element
}
