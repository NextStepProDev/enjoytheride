'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useId, useState } from 'react'

import { visiblePath } from '@/lib/seo'

export interface NavLink {
  href: string
  label: string
}

/** The link for the page you are on, or for a section you are inside (a trip under the list). */
function isCurrent(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`)
}

/**
 * The header's menu: a row of links on wide screens, a button with a panel
 * below `lg`. Client-side only for the current-page mark (the layout does not
 * know which page it wraps) and the toggle.
 *
 * The phone panel is in the HTML from the start, closed with `hidden`
 * (rule 8), and closes itself on navigation and on Escape.
 */
export function HeaderNav({
  links,
  label,
  menuLabels,
  languageSwitch,
}: {
  links: NavLink[]
  label: string
  menuLabels: { open: string; close: string }
  languageSwitch: React.ReactNode
}) {
  const pathname = visiblePath(usePathname() ?? '/')
  const [open, setOpen] = useState(false)
  const panelId = useId()

  // Close after navigating: the panel would otherwise cover the new page.
  const [shownFor, setShownFor] = useState(pathname)
  if (shownFor !== pathname) {
    setShownFor(pathname)
    setOpen(false)
  }

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  const items = links.map((link) => ({ ...link, current: isCurrent(pathname, link.href) }))

  return (
    <>
      <nav aria-label={label} className="hidden flex-1 justify-center lg:flex">
        <ul className="flex gap-0.5">
          {items.map((link) => (
            <li key={link.href}>
              <Link
                href={link.href}
                aria-current={link.current ? 'page' : undefined}
                className="inline-flex min-h-11 items-center px-3 text-base font-medium whitespace-nowrap xl:px-3.5 xl:text-[17px] hover:text-accent-dark aria-[current=page]:shadow-[inset_0_-2px_0_var(--color-accent)] on-photo:hover:text-accent-light"
              >
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <div className="ml-auto flex items-center gap-2">
        <span className="hidden lg:inline">{languageSwitch}</span>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          aria-label={open ? menuLabels.close : menuLabels.open}
          onClick={() => setOpen(!open)}
          className="inline-flex size-11 items-center justify-center rounded-full lg:hidden"
        >
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <path d={open ? 'M6 6l12 12M18 6L6 18' : 'M4 7h16M4 12h16M4 17h16'} />
          </svg>
        </button>
      </div>
      <nav
        id={panelId}
        aria-label={label}
        hidden={!open}
        className="absolute inset-x-0 top-full border-b border-line bg-bg px-5 pt-2 pb-7 lg:hidden"
      >
        <ul>
          {items.map((link) => (
            <li key={link.href}>
              <Link
                href={link.href}
                aria-current={link.current ? 'page' : undefined}
                className="flex min-h-14 origin-left items-center border-b border-line font-display text-[22px] leading-tight font-semibold aria-[current=page]:text-accent-dark"
              >
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
        <div className="mt-5">{languageSwitch}</div>
      </nav>
    </>
  )
}
