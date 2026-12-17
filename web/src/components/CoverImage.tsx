import Image from 'next/image'

import { focalPosition } from '@/lib/pageContent'
import type { Media } from '@/payload-types'

/**
 * A photo CROPPED to its box (the parent sets the shape and `relative`),
 * around its focal point (rule 22). `medium` for cards (rule 20: cards stay
 * on 750 px), the original through Next's optimiser for a large cover.
 * `alt ?? ''` (rule 18). Nothing when the relation is missing.
 */
export function CoverImage({
  media,
  size,
  sizes,
  priority = false,
}: {
  media: Media | number | null | undefined
  size: 'medium' | 'original'
  sizes: string
  priority?: boolean
}) {
  if (!media || typeof media === 'number' || !media.url) return null
  const src = size === 'medium' ? (media.sizes?.medium?.url ?? media.url) : media.url
  return (
    <Image
      src={src}
      alt={media.alt ?? ''}
      fill
      sizes={sizes}
      priority={priority}
      className="object-cover"
      style={{ objectPosition: focalPosition(media) }}
    />
  )
}
