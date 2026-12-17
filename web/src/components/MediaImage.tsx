import Image from 'next/image'

import type { Media } from '@/payload-types'

/**
 * A photo from the media library, through Next's optimiser from the original
 * (rule 20). Its shape is read from `medium`: Payload stores the original's
 * size WITHOUT the EXIF rotation, so a portrait shot from a phone would come
 * out as landscape. `alt ?? ''` — an undescribed photo is decorative (rule 18).
 * Nothing when the relation is missing (photo deleted, depth 0).
 */
export function MediaImage({
  media,
  sizes,
  className,
}: {
  media: Media | number | null | undefined
  sizes: string
  className?: string
}) {
  if (!media || typeof media === 'number' || !media.url) return null
  const shape = media.sizes?.medium?.width ? media.sizes.medium : media
  if (!shape.width || !shape.height) return null
  return (
    <Image
      src={media.url}
      alt={media.alt ?? ''}
      width={shape.width}
      height={shape.height}
      sizes={sizes}
      className={className}
    />
  )
}
