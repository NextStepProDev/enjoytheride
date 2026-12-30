import { asMedia } from '@/lib/aboutPeople'
import { hasText, webUrl } from '@/lib/pageContent'
import type { Media, PartnerList } from '@/payload-types'

/** The partners' logos on the home page, pure, so `node --test` covers it (rule 4). */

export interface Partner {
  id: string
  name: string
  logo: Media
  url: string | null
}

/** The rows with a name and a logo; one whose file was deleted from Media is skipped. */
export function partnersOf(list: Pick<PartnerList, 'partners'> | null): Partner[] {
  return (list?.partners ?? []).flatMap((row, index) => {
    const logo = asMedia(row.logo)
    if (!logo || !hasText(row.name)) return []
    return [{ id: row.id ?? String(index), name: row.name.trim(), logo, url: webUrl(row.url) }]
  })
}

export function validateLogo(value: unknown): true | string {
  return value ? true : 'Dodaj logo albo usuń tego partnera z listy.'
}

/** Empty = the logo is not a link. */
export function validatePartnerUrl(value: unknown): true | string {
  if (!hasText(value) || webUrl(value)) return true
  return 'Wklej pełny adres strony, razem z „https://”, np. „https://www.przyklad.pl”.'
}

/** What a logo covers, and the most it takes either way (px). */
const AREA = 6400
const MAX_WIDTH = 150
const MAX_HEIGHT = 76

/**
 * The size a logo is shown at: every one covers the same AREA, so a long name in one
 * line is not tiny beside a round badge, nor the badge a giant. An SVG that does not
 * say its size gets the whole box (`object-contain` keeps its shape).
 */
export function logoSize(logo: { width?: number | null; height?: number | null }): {
  width: number
  height: number
} {
  const { width, height } = logo
  if (!width || !height) return { width: MAX_WIDTH, height: MAX_HEIGHT }
  const scale = Math.min(Math.sqrt(AREA / (width * height)), MAX_WIDTH / width, MAX_HEIGHT / height)
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  }
}
