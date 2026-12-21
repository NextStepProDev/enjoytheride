import type { Media } from '@/payload-types'

import { CoverImage } from './CoverImage'

/**
 * Two photos, slightly turned and overlapping (18.12.2026, after a reference
 * site Agata liked): the first larger at the back, top right; the second in
 * front, lower left, with a frame of the ground's colour around it (the
 * band's on "O nas", `--band`, else the page's) so the two
 * read as separate prints. Both are cropped to a portrait around their focal
 * point (rule 22) — the pair needs one shape to hold together.
 *
 * The pair is at most 28rem wide (`max-w-md`), hence the fixed `sizes`: the
 * back photo 74% of it, the front one 56%.
 *
 * Turned by `rotate`, a transform: it never moves the layout around it, and
 * nothing here animates. Only when both photos exist — the caller shows a
 * single photo whole instead.
 */
export function TiltedPhotos({ back, front }: { back: Media; front: Media }) {
  return (
    <figure data-tilted-photos className="relative mx-auto aspect-[6/7] w-full max-w-md">
      <div className="absolute top-0 right-0 aspect-[4/5] w-[74%] rotate-2 overflow-hidden rounded-card bg-placeholder sm:rotate-3">
        <CoverImage media={back} size="original" sizes="(min-width: 28rem) 21rem, 74vw" />
      </div>
      <div className="absolute bottom-0 left-0 aspect-[4/5] w-[56%] -rotate-3 overflow-hidden rounded-card border-[6px] border-(--band,var(--color-bg)) bg-placeholder sm:-rotate-4">
        <CoverImage media={front} size="original" sizes="(min-width: 28rem) 16rem, 56vw" />
      </div>
    </figure>
  )
}
