import { hasRichText, hasText } from '@/lib/pageContent'
import type { AboutPage, Media } from '@/payload-types'

/** A photo as a document, or null — missing, deleted, or an id at depth 0. */
export function asMedia(media: Media | number | null | undefined): Media | null {
  return media && typeof media !== 'number' && media.url ? media : null
}

type Row = NonNullable<AboutPage['people']>[number]

export interface Person {
  id: string
  name: string | null
  role: string | null
  bio: Row['bio']
  photo: Media | null
  secondPhoto: Media | null
  /** The role / the bio came from the Polish page: the English one had none. */
  roleInPolish: boolean
  bioInPolish: boolean
}

/**
 * The people of "O nas" in this language. A person whose texts are not
 * translated shows with the POLISH ones (decided 21.12.2026, Mateusz: a
 * person must never vanish from the English page for want of a translation) —
 * a deliberate exception to `fallback: false`, FIELD BY FIELD (an English role
 * never hides the Polish bio), matched by the row's id (rows are shared by
 * both languages). A row with nothing in it is skipped. Pure,
 * so `node --test` covers it (rule 4).
 */
export function peopleOf(page: AboutPage | null, polish: AboutPage | null): Person[] {
  return (page?.people ?? []).flatMap((row) => {
    const pl = polish?.people?.find((other) => other.id === row.id)
    const roleInPolish = !hasText(row.role) && hasText(pl?.role)
    const bioInPolish = !hasRichText(row.bio) && hasRichText(pl?.bio)
    const role = roleInPolish ? pl?.role : row.role
    const bio = bioInPolish ? pl?.bio : row.bio
    const person: Person = {
      id: row.id ?? '',
      name: hasText(row.name) ? row.name : null,
      role: hasText(role) ? role : null,
      bio: hasRichText(bio) ? bio : null,
      photo: asMedia(row.photo),
      secondPhoto: asMedia(row.secondPhoto),
      roleInPolish,
      bioInPolish,
    }
    const empty =
      !person.name && !person.role && !person.bio && !person.photo && !person.secondPhoto
    return empty ? [] : [person]
  })
}
