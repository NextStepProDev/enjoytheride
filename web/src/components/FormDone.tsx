'use client'

import { useEffect, useRef, type ReactNode } from 'react'

/**
 * The thank-you that takes a form's place, brought into view and focused.
 *
 * Without it nobody saw it (measured 25.12.2026): the button sits at the end of
 * a long form, the form goes, the browser keeps the scroll position, and the
 * visitor was left at the footer, the thank-you 1032 px above a phone's screen.
 *
 * To the top of the window, not its middle: in a low one a tall box would lose
 * its heading. Without JavaScript the answer is a page of its own, read from
 * the top.
 */
export function FormDone({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    box.current?.scrollIntoView({ block: 'start' })
    box.current?.focus({ preventScroll: true })
  }, [])
  return (
    <div
      ref={box}
      role="status"
      tabIndex={-1}
      className="scroll-mt-6 rounded-card bg-surface p-8 outline-none"
    >
      {children}
    </div>
  )
}
