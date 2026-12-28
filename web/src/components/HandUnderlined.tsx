'use client'

import { useLayoutEffect, useRef, useState } from 'react'

import { HandLine } from './HandLine'

/**
 * A heading's text with its hand-drawn underline (`HandLine`): one
 * thin pen line, like the logo's letters, its own for every text, the full
 * length of the heading. Goes INSIDE the `<h1>`; decoration only. Both in the logo's
 * gradient, as Agata asked (28.12.2026).
 *
 * Full length = the longest line: the browser measures the text's lines and
 * gives the line's box that width (a box that wraps is as wide as its
 * container, not as its text); `HandLine` then draws in it.
 */
export function HandUnderlined({ text }: { text: string }) {
  const textRef = useRef<HTMLSpanElement>(null)
  const [width, setWidth] = useState<number | null>(null)

  useLayoutEffect(() => {
    const node = textRef.current
    if (!node) return
    const measure = () => {
      const range = document.createRange()
      range.selectNodeContents(node)
      const rects = [...range.getClientRects()]
      if (rects.length === 0) return
      const left = Math.min(...rects.map((r) => r.left))
      const right = Math.max(...rects.map((r) => r.right))
      setWidth(Math.ceil(right - left))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(node.parentElement ?? node)
    // The heading's face can arrive after the first measure. In a heading of
    // several lines it moves the breaks without resizing any box, so the
    // observer stays silent and the line was too short (24.12.2026).
    document.fonts.addEventListener('loadingdone', measure)
    return () => {
      observer.disconnect()
      document.fonts.removeEventListener('loadingdone', measure)
    }
  }, [text])

  return (
    <span className="block w-fit max-w-full">
      <span
        ref={textRef}
        className="logo-gradient"
        style={{ '--title': width ? `${width}px` : undefined } as React.CSSProperties}
      >
        {text}
      </span>
      <HandLine
        text={text}
        className="mt-[0.1em] block h-[0.14em] max-w-full"
        style={{ width: width ?? '100%' }}
      />
    </span>
  )
}
