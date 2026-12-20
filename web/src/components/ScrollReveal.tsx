'use client'

import { usePathname } from 'next/navigation'
import { useEffect } from 'react'

import {
  alreadyInView,
  REVEAL_ATTRIBUTE,
  REVEAL_INITIAL_ATTRIBUTE,
  REVEAL_READY_CLASS,
  REVEALED_ATTRIBUTE,
  revealDelay,
} from '@/lib/reveal'

/**
 * Content that rises into view on scrolling (19.12.2026): an element with
 * `data-reveal` is hidden until it comes on screen, then fades in, 16 px up,
 * ONCE — scrolling back never hides it again. Elements that come in together
 * (a row of cards) follow one another (`revealDelay`).
 *
 * Nothing is hidden by the HTML itself: the CSS hides only under `<html
 * class="reveal-ready">`, which this sets after it has marked what is ALREADY
 * on screen as revealed — so without JavaScript, or before it runs,
 * everything shows, and the first screen never waits. Reduced motion and
 * print show everything (`globals.css`).
 *
 * Used sparingly, on purpose (home, trip list, a trip's programme and
 * photos, the "Dlaczego z nami?" rows): never documents, forms or the FAQ.
 * What is on the first screen is never hidden; it is marked
 * `data-reveal-initial`, and only a photo coming in from its side glides
 * into place from there, fully visible (20.12.2026).
 */
export function ScrollReveal() {
  // Every page (a client navigation) brings its own elements. There
  // `.reveal-ready` is on already, so the new page's first screen fades in
  // once — an entrance, not a wait: the old page was on screen meanwhile.
  const pathname = usePathname()
  useEffect(() => {
    const pending = [
      ...document.querySelectorAll<HTMLElement>(
        `[${REVEAL_ATTRIBUTE}]:not([${REVEALED_ATTRIBUTE}])`,
      ),
    ]
    const hidden = pending.filter((element) => {
      const { top, bottom } = element.getBoundingClientRect()
      if (!alreadyInView(top, bottom, window.innerHeight)) return true
      element.setAttribute(REVEALED_ATTRIBUTE, '')
      // On screen from the start: never hidden. A photo that comes in from
      // its side (`data-reveal="from-left|from-right"`) still glides into
      // place — fully visible all along (`globals.css`).
      element.setAttribute(REVEAL_INITIAL_ATTRIBUTE, '')
      return false
    })
    document.documentElement.classList.add(REVEAL_READY_CLASS)
    if (hidden.length === 0) return

    const observer = new IntersectionObserver(
      (entries) => {
        entries
          .filter((entry) => entry.isIntersecting)
          .forEach((entry, index) => {
            const element = entry.target as HTMLElement
            element.style.transitionDelay = `${revealDelay(index)}ms`
            element.setAttribute(REVEALED_ATTRIBUTE, '')
            observer.unobserve(element)
          })
      },
      // Once it is a little INSIDE the screen (8% above its bottom edge), so
      // the rise is seen, not spent below the edge.
      { rootMargin: '0px 0px -8% 0px' },
    )
    hidden.forEach((element) => observer.observe(element))
    return () => observer.disconnect()
  }, [pathname])
  return null
}
