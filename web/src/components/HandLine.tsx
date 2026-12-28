'use client'

import { useId, useLayoutEffect, useRef, useState } from 'react'

import { handLine } from '@/lib/handStroke'

/**
 * The hand-drawn line itself (`lib/handStroke.ts`): an `<svg>` that measures
 * its own box and draws the line in its real pixels, again on a resize. The
 * server sends the empty box (the line needs the width): decoration only,
 * `aria-hidden`, so nothing is missing without JavaScript but the stroke.
 *
 * The box's size comes from `className` (a height, a width); the line is as thin as
 * the logo's lines and runs through its gradient, navy to sky.
 */
export function HandLine({
  text,
  className,
  style,
  strokeWidth = 1.3,
}: {
  text: string
  className: string
  style?: React.CSSProperties
  strokeWidth?: number
}) {
  const gradient = useId()
  const ref = useRef<SVGSVGElement>(null)
  const [size, setSize] = useState<[number, number] | null>(null)

  useLayoutEffect(() => {
    const node = ref.current
    if (!node) return
    const measure = () => {
      const { width, height } = node.getBoundingClientRect()
      if (width > 0 && height > 0) setSize([Math.round(width), Math.round(height)])
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  return (
    <svg
      ref={ref}
      aria-hidden="true"
      data-hand-underline=""
      className={className}
      style={style}
      viewBox={size ? `0 0 ${size[0]} ${size[1]}` : undefined}
    >
      {size && (
        <>
          <linearGradient id={gradient} gradientUnits="userSpaceOnUse" x2={size[0]}>
            <stop style={{ stopColor: 'var(--color-accent)' }} />
            <stop offset="1" style={{ stopColor: 'var(--color-sky)' }} />
          </linearGradient>
          <path
            d={handLine(text, size[0], size[1])}
            fill="none"
            stroke={`url(#${gradient})`}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}
    </svg>
  )
}
