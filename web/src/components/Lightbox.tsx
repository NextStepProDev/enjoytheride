import Image from 'next/image'
import Link from 'next/link'
import { Fragment } from 'react'

import type { Locale } from '@/i18n/config'
import { getDictionary } from '@/i18n/dictionaries'
import { neighbours, openPhotoId, photoHref, PHOTO_PARAM } from '@/lib/gallery'

import { CrossfadeImage } from './CrossfadeImage'
import { LightboxBehavior } from './LightboxBehavior'

const PHOTO_SIZES = '100vw'
const BACKDROP_SIZES = '25vw'

export interface LightboxPhoto {
  id: number
  /** The original — the optimiser resizes it for the screen (rule 20). */
  url: string
  width: number
  height: number
  alt: string
}

export type Query = Record<string, string | string[] | undefined>

/**
 * The enlarged photo on the page at `path` — the gallery's, a trip's — when
 * the address asks for one (`lib/gallery.ts`); nothing otherwise. From
 * abcwspinania's gallery: rendered on the server, every control a real link,
 * so closing and paging work without JavaScript; `LightboxBehavior` adds the
 * keys, the swipe, the focus trap and the scroll lock.
 *
 * `canonical` needs nothing: it is built from the path, never the query, so
 * fifty `?zdjecie=` addresses are one page to a search engine.
 */
export function Lightbox({
  lang,
  path,
  photos,
  query,
}: {
  lang: Locale
  path: string
  photos: LightboxPhoto[]
  query: Query
}) {
  const ids = photos.map((photo) => photo.id)
  const openId = openPhotoId(query[PHOTO_PARAM[lang]], ids)
  if (openId === null) return null
  const index = ids.indexOf(openId)
  const photo = photos[index]!
  const { previousId, nextId } = neighbours(ids, openId)
  const href = (id: number | null) => (id === null ? null : photoHref(path, lang, id))
  const previousHref = href(previousId)
  const nextHref = href(nextId)
  const t = getDictionary(lang).lightbox
  const control =
    'flex size-12 shrink-0 items-center justify-center rounded-full bg-on-ink/10 text-on-ink hover:bg-on-ink/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-on-ink'

  return (
    <LightboxBehavior
      currentId={openId}
      closeHref={path}
      previousHref={previousHref}
      nextHref={nextHref}
      label={t.dialog}
    >
      {/* The backdrop: the photo itself, enlarged, blurred and darkened — each
          photo brings its own colours (19.12.2026, instead of a plain navy).
          A small file: blurred, its pixels never show. Decoration only; the
          dark grey under it stands in until the first one loads. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
      >
        <CrossfadeImage
          src={photo.url}
          alt=""
          sizes={BACKDROP_SIZES}
          fade
          className="scale-125 object-cover blur-3xl saturate-150"
        />
        <div className="absolute inset-0 bg-shade/45" />
      </div>
      <div className="flex w-full items-center justify-between gap-4">
        <p className="pl-2 font-mono text-sm text-on-ink" aria-live="polite">
          {index + 1} {t.of} {photos.length}
        </p>
        <Link href={path} scroll={false} className={control} aria-label={t.close}>
          <Icon d="M6 6l12 12M18 6L6 18" />
        </Link>
      </div>

      {/* The photo fills this band, fitted (`object-contain`): a portrait
          after a landscape changes nothing in the layout while it fades in.
          The arrows lie over the band's edges; on a computer the photo keeps
          clear of them. */}
      <div className="relative my-3 min-h-0 w-full flex-1">
        <div className="absolute inset-0 sm:inset-x-16">
          <CrossfadeImage
            src={photo.url}
            alt={photo.alt}
            sizes={PHOTO_SIZES}
            className="object-contain"
          />
        </div>
        {previousHref && (
          <Link
            href={previousHref}
            scroll={false}
            className={`${control} absolute top-1/2 left-0 z-10 -translate-y-1/2 max-sm:bg-shade/60`}
            aria-label={t.previous}
          >
            <Icon d="M15 5l-7 7 7 7" />
          </Link>
        )}
        {nextHref && (
          <Link
            href={nextHref}
            scroll={false}
            className={`${control} absolute top-1/2 right-0 z-10 -translate-y-1/2 max-sm:bg-shade/60`}
            aria-label={t.next}
          >
            <Icon d="M9 5l7 7-7 7" />
          </Link>
        )}
      </div>

      {/* As tall as the bar above, so the band — and the photo centred in it —
          sits in the middle of the screen, not lower by the bar's height. */}
      <div aria-hidden="true" className="h-12 shrink-0" />

      {/* The neighbours, fetched while this one is looked at — the same
          `sizes`, so the same files: the next arrow finds them in the cache. */}
      <div
        aria-hidden="true"
        className="pointer-events-none invisible absolute size-px overflow-hidden"
      >
        {[previousId, nextId].map((id) => {
          const neighbour = id === null ? null : photos[ids.indexOf(id)]
          return neighbour ? (
            <Fragment key={neighbour.id}>
              <Image src={neighbour.url} alt="" fill sizes={PHOTO_SIZES} loading="eager" />
              <Image src={neighbour.url} alt="" fill sizes={BACKDROP_SIZES} loading="eager" />
            </Fragment>
          ) : null
        })}
      </div>
    </LightboxBehavior>
  )
}

/** A 24-unit line icon in the text's colour; decoration — the link has the name. */
function Icon({ d }: { d: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="size-5"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={d} />
    </svg>
  )
}
