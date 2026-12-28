import Image from 'next/image'
import Link from 'next/link'

import { localePath } from '@/i18n/config'
import { getDictionary } from '@/i18n/dictionaries'
import { Lightbox } from '@/components/Lightbox'
import { getGalleryPhotos } from '@/lib/content'
import { formatPhotoCount, photoHref, tileDomId } from '@/lib/gallery'
import { GALLERY } from '@/lib/seo'
import type { GalleryPhoto } from '@/payload-types'

import { ContentPage } from './ContentPage'
import { contentMetadata, type PageDefinition } from './pageRoute'

/** A photo as a tile — null when it has no file or no size to lay out. */
function tile(photo: GalleryPhoto) {
  const medium = photo.sizes?.medium
  const src = medium?.url ?? photo.url
  const width = medium?.width ?? photo.width
  const height = medium?.height ?? photo.height
  // The original's size too: the enlargement (`Lightbox`) shows the original.
  if (!src || !photo.url || !width || !height || !photo.width || !photo.height) return null
  return {
    src,
    width,
    height,
    original: photo.url,
    originalWidth: photo.width,
    originalHeight: photo.height,
    alt: photo.alt ?? '',
  }
}

/** The photos that can be shown — the SAME list decides the page and its `noindex`. */
export async function getTiles(lang: Parameters<typeof getGalleryPhotos>[0]) {
  return (await getGalleryPhotos(lang)).flatMap((photo) => {
    const t = tile(photo)
    return t ? [{ id: photo.id, ...t }] : []
  })
}

/**
 * "Galeria" ↔ "Gallery" — the `gallery-photos` collection, newest first, in
 * columns that keep every photo's own shape (nothing cropped, nothing
 * padded). A tile opens the photo enlarged on this page — `?zdjecie=<id>`,
 * the address's state (`Lightbox`, from abcwspinania) — never the bare file.
 *
 * Tiles stay on `medium` (rule 20) with `sizes` measured against the frame:
 * at 1440 px a tile is 384 px wide, and the old 20rem made a retina screen
 * take a file too small. Only the FIRST photo loads eagerly: in columns the
 * DOM runs DOWN the first column, so "the first three" would fetch photos
 * below the fold while the tops of the other columns waited.
 */
export const galleryPage: PageDefinition = {
  usesQuery: true,
  async metadata(lang) {
    const tiles = await getTiles(lang)
    return contentMetadata(lang, GALLERY, getDictionary(lang).nav.gallery, {
      empty: tiles.length === 0,
    })
  },
  async render(lang, _draft, query) {
    const tiles = await getTiles(lang)
    const t = getDictionary(lang)
    const path = localePath(lang, GALLERY[lang])
    return (
      <ContentPage lang={lang} heading={t.nav.gallery} empty={tiles.length === 0} wide>
        <p className="mt-4 font-mono text-sm text-muted">{formatPhotoCount(lang, tiles.length)}</p>
        <ul className="mt-8 columns-1 gap-4 sm:columns-2 lg:columns-3">
          {tiles.map((photo, index) => (
            // The gap is PADDING, inside the tile, never a margin: a margin at
            // the foot of a column can carry over to the top of the next one
            // (WebKit), and the third column started lower — reported
            // 19.12.2026; Chromium showed it at no width.
            <li key={photo.id} className="break-inside-avoid pb-4">
              <Link
                id={tileDomId(photo.id)}
                href={photoHref(path, lang, photo.id)}
                scroll={false}
                // A link holding only an image with `alt=""` has no name — give it one.
                aria-label={photo.alt.trim() ? undefined : `${t.pages.photo} ${index + 1}`}
                className="block rounded-card bg-placeholder hover:opacity-90 [&_img]:rounded-card"
              >
                <Image
                  src={photo.src}
                  alt={photo.alt}
                  width={photo.width}
                  height={photo.height}
                  sizes="(min-width: 80rem) 24rem, (min-width: 64rem) 31vw, (min-width: 40rem) 47vw, 92vw"
                  loading={index === 0 ? 'eager' : undefined}
                  className="h-auto w-full"
                />
              </Link>
            </li>
          ))}
        </ul>
        <Lightbox
          lang={lang}
          path={path}
          photos={tiles.map((photo) => ({
            id: photo.id,
            url: photo.original,
            width: photo.originalWidth,
            height: photo.originalHeight,
            alt: photo.alt,
          }))}
          query={query}
        />
      </ContentPage>
    )
  },
}
