'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef } from 'react'

import { focusTrapTarget, swipeDirection, tileDomId, type FocusPosition } from '@/lib/gallery'

/**
 * The only interactive part of the enlarged photo (from abcwspinania's
 * `GalleryLightboxBehavior`). Everything a mouse does is plain links
 * rendered on the server (`Lightbox`); this adds what HTML cannot: the keys
 * (Esc, ←, →), a swipe on a phone, the focus trap and the scroll lock.
 *
 * Paging does NOT unmount this component — only the photo inside changes —
 * hence the split of the effects below.
 */
export function LightboxBehavior({
  children,
  currentId,
  closeHref,
  previousHref,
  nextHref,
  label,
}: {
  children: React.ReactNode
  currentId: number
  closeHref: string
  previousHref: string | null
  nextHref: string | null
  label: string
}) {
  const router = useRouter()
  const dialogRef = useRef<HTMLDivElement>(null)

  // Read on close, so it must be the CURRENT photo: someone who pages 17 → 18
  // → 19 and closes lands back on tile 19, not 17 somewhere up the page.
  // Synced in an effect: React forbids writing a ref during render.
  const currentIdRef = useRef(currentId)
  useEffect(() => {
    currentIdRef.current = currentId
  }, [currentId])

  // Once per viewing, NOT per photo: moving focus on every arrow would cut a
  // screen reader off mid-sentence.
  useEffect(() => {
    dialogRef.current?.focus()
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previousOverflow
      document.getElementById(tileDomId(currentIdRef.current))?.focus({ preventScroll: true })
    }
  }, [])

  // Rebound with every photo: the addresses change, or the arrows would keep
  // going to the first pair.
  useEffect(() => {
    // `router.push`, never `router.back()`: someone may have come straight
    // from a sent link, with no page behind them in this tab's history.
    const go = (href: string | null) => href && router.push(href, { scroll: false })

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') return void go(closeHref)
      if (event.key === 'ArrowLeft') return void go(previousHref)
      if (event.key === 'ArrowRight') return void go(nextHref)
      if (event.key !== 'Tab') return
      const dialog = dialogRef.current
      const focusable = dialog?.querySelectorAll<HTMLElement>('a[href]')
      if (!dialog || !focusable || focusable.length === 0) return
      const first = focusable[0]!
      const last = focusable[focusable.length - 1]!
      const active = document.activeElement
      const position: FocusPosition =
        active === dialog
          ? 'container'
          : first === last
            ? 'only'
            : active === first
              ? 'first'
              : active === last
                ? 'last'
                : 'middle'
      const target = focusTrapTarget(event.shiftKey, position)
      if (!target) return
      event.preventDefault()
      ;(target === 'first' ? first : last).focus()
    }

    // A swipe: one finger, measured from where it went down to where it lifts.
    let start: { x: number; y: number } | null = null
    const onTouchStart = (event: TouchEvent) => {
      start =
        event.touches.length === 1
          ? { x: event.touches[0]!.clientX, y: event.touches[0]!.clientY }
          : null
    }
    const onTouchEnd = (event: TouchEvent) => {
      const touch = event.changedTouches[0]
      if (!start || !touch) return
      const direction = swipeDirection(touch.clientX - start.x, touch.clientY - start.y)
      start = null
      if (direction) go(direction === 'next' ? nextHref : previousHref)
    }

    const dialog = dialogRef.current
    document.addEventListener('keydown', onKeyDown)
    dialog?.addEventListener('touchstart', onTouchStart, { passive: true })
    dialog?.addEventListener('touchend', onTouchEnd)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      dialog?.removeEventListener('touchstart', onTouchStart)
      dialog?.removeEventListener('touchend', onTouchEnd)
    }
  }, [router, closeHref, previousHref, nextHref])

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={label}
      tabIndex={-1}
      className="fixed inset-0 z-50 isolate flex flex-col items-center bg-shade p-3 text-on-ink outline-none sm:p-6"
    >
      {children}
    </div>
  )
}
