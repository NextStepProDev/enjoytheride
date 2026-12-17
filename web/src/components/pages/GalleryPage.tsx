import Image from 'next/image'

import { getDictionary } from '@/i18n/dictionaries'
import { getGalleryPhotos } from '@/lib/content'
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
  if (!src || !photo.url || !width || !height) return null
  return { src, width, height, original: photo.url, alt: photo.alt ?? '' }
}

/** The photos that can be shown — the SAME list decides the page and its `noindex`. */
async function getTiles(lang: Parameters<typeof getGalleryPhotos>[0]) {
  return (await getGalleryPhotos(lang)).flatMap((photo) => {
    const t = tile(photo)
    return t ? [{ id: photo.id, ...t }] : []
  })
}

/**
 * "Galeria" ↔ "Gallery" — the `gallery-photos` collection, newest first.
 * Tiles stay on `medium` (rule 20); a tile links to the original. The
 * enlarged view (abcwspinania keeps it in the address, `?zdjecie=<id>`)
 * comes with the design.
 */
export const galleryPage: PageDefinition = {
  async metadata(lang) {
    const tiles = await getTiles(lang)
    return contentMetadata(lang, GALLERY, getDictionary(lang).nav.gallery, {
      empty: tiles.length === 0,
    })
  },
  async render(lang) {
    const tiles = await getTiles(lang)
    return (
      <ContentPage
        lang={lang}
        heading={getDictionary(lang).nav.gallery}
        empty={tiles.length === 0}
        wide
      >
        <ul className="mt-10 columns-1 gap-4 sm:columns-2 lg:columns-3">
          {tiles.map((photo, index) => (
            <li key={photo.id} className="mb-4 break-inside-avoid">
              {/* A link holding only an image with `alt=""` has no name — give it one. */}
              <a
                href={photo.original}
                aria-label={
                  photo.alt.trim() ? undefined : `${getDictionary(lang).pages.photo} ${index + 1}`
                }
              >
                <Image
                  src={photo.src}
                  alt={photo.alt}
                  width={photo.width}
                  height={photo.height}
                  sizes="(min-width: 64rem) 20rem, (min-width: 40rem) 50vw, 100vw"
                  className="h-auto w-full"
                />
              </a>
            </li>
          ))}
        </ul>
      </ContentPage>
    )
  },
}
