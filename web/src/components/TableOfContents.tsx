'use client'

import { useEffect, useState } from 'react'

import type { TocEntry } from '@/lib/toc'

/** How far below the window's top a heading counts as "being read". */
const READING_LINE = 140

/**
 * A long document's contents beside its text (wide screens only — on a phone
 * the text has the whole width). Plain anchors: it works without JavaScript;
 * with it, the section being read is marked (`aria-current="location"`).
 */
export function TableOfContents({ entries, label }: { entries: TocEntry[]; label: string }) {
  const [current, setCurrent] = useState<string | null>(null)

  useEffect(() => {
    let frame = 0
    const update = () => {
      frame = 0
      let active: string | null = null
      for (const { id } of entries) {
        const heading = document.getElementById(id)
        if (heading && heading.getBoundingClientRect().top <= READING_LINE) active = id
      }
      setCurrent(active)
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [entries])

  return (
    <nav aria-label={label}>
      <p className="eyebrow text-muted">{label}</p>
      <ol className="mt-4 border-l border-line">
        {entries.map(({ id, label: text }) => (
          <li key={id}>
            <a
              href={`#${id}`}
              aria-current={current === id ? 'location' : undefined}
              className="-ml-px block origin-left border-l-2 border-transparent py-1.5 pl-4 text-[15px] leading-snug text-muted hover:text-ink aria-[current=location]:border-sky aria-[current=location]:font-medium aria-[current=location]:text-accent"
            >
              {text}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  )
}
