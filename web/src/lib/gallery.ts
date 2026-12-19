/**
 * The enlarged photo (`components/Lightbox.tsx`) — pure functions, no
 * Payload: tested under `node --test` (rule 4). From abcwspinania's
 * `lib/gallery.ts`, in two languages.
 *
 * The open photo is a state of the ADDRESS, not of the browser
 * (`/galeria?zdjecie=12` ↔ `/en/gallery?photo=12`, a trip's page the same):
 * rendered on the server, so it works without JavaScript, one photo can be
 * sent to someone, and Back closes it. What lives here is every decision and
 * every string the server's view and the browser's behaviour must agree on.
 */
import type { Locale } from '@/i18n/config'

/** The address's parameter — a word of the page's language, like every URL here. */
export const PHOTO_PARAM: Record<Locale, string> = { pl: 'zdjecie', en: 'photo' }

/** The page at `path` with photo `id` open. */
export function photoHref(path: string, lang: Locale, id: number): string {
  return `${path}?${PHOTO_PARAM[lang]}=${id}`
}

export interface Neighbours {
  previousId: number | null
  nextId: number | null
}

/**
 * The photos either side of `currentId`, wrapping round at both ends. An id
 * not in the list, or a list of one, has none: otherwise a stale id would
 * draw one dead arrow and one working one, and a single photo two arrows
 * pointing at itself.
 */
export function neighbours(ids: number[], currentId: number): Neighbours {
  const index = ids.indexOf(currentId)
  if (index === -1 || ids.length < 2) return { previousId: null, nextId: null }
  return {
    previousId: ids[(index - 1 + ids.length) % ids.length]!,
    nextId: ids[(index + 1) % ids.length]!,
  }
}

/**
 * The parameter as the id of a photo that IS on the page, else null. Checked
 * against the list, not just parsed: a link saved today can name a photo
 * Agata deletes tomorrow — then the page shows, with nothing open, never an
 * empty enlargement. A repeated parameter (`?zdjecie=1&zdjecie=2`) is no
 * answer.
 */
export function openPhotoId(raw: string | string[] | undefined, ids: number[]): number | null {
  if (typeof raw !== 'string' || !/^\d+$/.test(raw)) return null
  const id = Number(raw)
  return ids.includes(id) ? id : null
}

/**
 * Where focus is among the enlargement's links when Tab is pressed. `only`
 * is its own case: one photo shows no arrows, the close link is the whole
 * tab order and both directions come back to it.
 */
export type FocusPosition = 'container' | 'only' | 'first' | 'middle' | 'last'

/**
 * Which end Tab must jump to, or null to let the browser move. `container`
 * is focus right after opening, on the dialog itself: forward the browser
 * walks into the first link alone, but BACKWARDS it would leave the dialog
 * for a tile underneath, focused and invisible.
 */
export function focusTrapTarget(
  shiftKey: boolean,
  position: FocusPosition,
): 'first' | 'last' | null {
  if (position === 'only') return 'first'
  if (!shiftKey) return position === 'last' ? 'first' : null
  return position === 'first' || position === 'container' ? 'last' : null
}

/** The `id` of a photo's tile — focus goes back to it when the photo closes. */
export function tileDomId(id: number): string {
  return `photo-${id}`
}

/**
 * Which way a finger swiped across the enlargement: left = the next photo,
 * right = the previous one, anything shorter than `MIN_SWIPE` px or more
 * up-and-down than sideways (scrolling, a pinch) = nothing.
 */
export const MIN_SWIPE = 50

export function swipeDirection(dx: number, dy: number): 'next' | 'previous' | null {
  if (Math.abs(dx) < MIN_SWIPE || Math.abs(dx) <= Math.abs(dy)) return null
  return dx < 0 ? 'next' : 'previous'
}

const PHOTO_WORDS: Record<Locale, (count: number) => string> = {
  // Polish: 1 zdjęcie; 2–4, 22–24… zdjęcia (not 12–14); else zdjęć.
  pl: (count) => {
    if (count === 1) return 'zdjęcie'
    const tens = count % 100
    const units = count % 10
    return units >= 2 && units <= 4 && (tens < 12 || tens > 14) ? 'zdjęcia' : 'zdjęć'
  },
  en: (count) => (count === 1 ? 'photo' : 'photos'),
}

/** "14 zdjęć" / "14 photos" — the count under the gallery's heading. */
export function formatPhotoCount(lang: Locale, count: number): string {
  return `${count} ${PHOTO_WORDS[lang](count)}`
}
