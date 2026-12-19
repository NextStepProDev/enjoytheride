'use client'

import Image from 'next/image'
import { useEffect, useState } from 'react'

import { nextLayers, type Layer } from '@/lib/crossfade'

/** How long, with `fade`, the new picture takes to fade in over the old one —
 * the `duration-200` in the class below. */
const FADE_MS = 200

/**
 * An image that, when `src` changes, keeps the old picture on screen until
 * the new one has LOADED — the enlarged photo's paging (`Lightbox`).
 * Remounting a plain `<Image>` per photo left the frame empty until the file
 * came, and the backdrop flashed through (19.12.2026).
 *
 * Then, with `fade`, the new one fades in over the old (the blurred
 * backdrop); without it, the new one REPLACES the old in the same frame (the
 * photo): a fade over a picture of another shape left the old one showing
 * around the new for ~180 ms, measured per frame — two photos overlapping.
 *
 * Fills its parent (`fill`); the parent sets the box, `className` the fit
 * (`object-contain` for the photo, `object-cover` + blur for the backdrop).
 * The first picture is the server's, shown at once — so it also works
 * without JavaScript. Only the newest layer carries `alt`.
 */
export function CrossfadeImage({
  src,
  alt,
  sizes,
  className,
  fade = false,
}: {
  src: string
  alt: string
  sizes: string
  className: string
  fade?: boolean
}) {
  const [layers, setLayers] = useState<Layer[]>([{ src, loaded: true }])
  // A new `src` adds a layer during render (React's "adjust state when a prop
  // changes"), on top of the newest picture that is already showing.
  const [currentSrc, setCurrentSrc] = useState(src)
  if (src !== currentSrc) {
    setCurrentSrc(src)
    setLayers((all) => nextLayers(all, src))
  }

  // Once the newest is in (and, with `fade`, faded in), the ones under it go.
  const top = layers[layers.length - 1]!
  useEffect(() => {
    if (!top.loaded || layers.length === 1) return
    const timer = setTimeout(() => setLayers([top]), fade ? FADE_MS + 50 : 0)
    return () => clearTimeout(timer)
  }, [top, layers.length, fade])

  // Without the fade a loaded newest picture is drawn alone at once — not one
  // effect later, which would paint a frame of both.
  const drawn = !fade && top.loaded ? [top] : layers
  return drawn.map((layer) => {
    const newest = layer === top
    return (
      <Image
        key={layer.src}
        src={layer.src}
        alt={newest ? alt : ''}
        aria-hidden={newest ? undefined : true}
        fill
        sizes={sizes}
        loading="eager"
        onLoad={() =>
          setLayers((all) =>
            all.map((other) => (other.src === layer.src ? { ...other, loaded: true } : other)),
          )
        }
        className={`${className} ${fade ? 'transition-opacity duration-200 ease-out motion-reduce:transition-none' : ''} ${layer.loaded ? 'opacity-100' : 'opacity-0'}`}
      />
    )
  })
}
