'use client'

import Link, { useLinkStatus } from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useId, useState } from 'react'

import { bookingTargets, visiblePath } from '@/lib/seo'

export interface NavLink {
  href: string
  label: string
}

/** The link for the page you are on, or for a section you are inside (a trip under the list). */
function isCurrent(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`)
}

/**
 * "Zapisz się" (Agata's wish from her first mail). To the list of trips, or, on
 * the page of a trip one can book, straight to its form: both links are in the
 * HTML and the page's own mark (`data-bookable`, `globals.css`) picks one, so a
 * finished trip, a draft or a 404 leads to the list and never to a dead end.
 * Gone on the list, where it would do nothing, and on a form, where a click would
 * lose what is half filled in.
 */
function BookButton({ pathname, label }: { pathname: string; label: string }) {
  const { list, trip } = bookingTargets(pathname)
  const look =
    'btn btn-gradient min-h-11 px-[min(1rem,4vw)] text-[15px] whitespace-nowrap sm:px-6 sm:text-base'
  if (!list) return null
  return (
    <>
      <Link href={list} className={`${look} ${trip ? 'on-bookable:hidden' : ''}`}>
        {label}
      </Link>
      {trip && (
        <Link href={trip} className={`${look} not-on-bookable:hidden`}>
          {label}
        </Link>
      )}
    </>
  )
}

/**
 * Marks the tab just clicked until its page arrives (`has-data-pending:` on the link):
 * with nothing changing on a slow connection people clicked again (28.12.2026).
 */
function Pending() {
  return useLinkStatus().pending ? <span data-pending="" hidden /> : null
}

/**
 * The header's menu: a row of links on wide screens, a button with a panel
 * below `nav` (`globals.css`). "Zapisz się" stands in the bar at every width.
 * Client-side only for what depends on the page (the layout does not know which
 * one it wraps) and the toggle.
 *
 * The phone panel is in the HTML from the start, closed with `hidden`
 * (rule 8), and closes itself on navigation and on Escape.
 *
 * `prefetch`: the gallery and the contact page are rendered on every request, and such
 * pages Next fetches only on the click unless told to.
 */
export function HeaderNav({
  links,
  label,
  menuLabels,
  bookLabel,
  languageSwitch,
  social,
}: {
  links: NavLink[]
  label: string
  menuLabels: { open: string; close: string }
  bookLabel: string
  languageSwitch: React.ReactNode
  /** The networks' icons; nothing when no profile is filled in. */
  social: React.ReactNode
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

  // The icons and the flag stand halfway between the menu's last word and "Zapisz się"
  // (Agata, 30.12.2026), however many networks there are. The padding is the menu
  // link's own, on the other side; the box begins right at that link (`-ml-4`, the bar's
  // gap), or two icons pushed the menu off the middle. No button = at the edge.
  const { list: hasBookButton } = bookingTargets(pathname)
  const iconsPlace = hasBookButton ? 'mx-auto pr-2.5 xl:pr-3.5' : 'ml-auto'

  const items = links.map((link) => ({ ...link, current: isCurrent(pathname, link.href) }))

  return (
    <>
      <nav aria-label={label} className="hidden nav:block">
        <ul className="flex gap-0.5">
          {items.map((link) => (
            <li key={link.href}>
              <Link
                href={link.href}
                prefetch
                aria-current={link.current ? 'page' : undefined}
                className="inline-flex min-h-11 items-center px-2.5 text-base font-medium whitespace-nowrap xl:px-3.5 xl:text-[17px] hover:text-accent-mid aria-[current=page]:shadow-[inset_0_-2px_0_var(--color-accent)] has-data-pending:shadow-[inset_0_-2px_0_var(--color-accent)]"
              >
                {link.label}
                <Pending />
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <div className="ml-auto flex items-center gap-1.5 sm:gap-3 nav:-ml-4 nav:gap-0">
        <div className={`hidden items-center gap-1 nav:flex ${iconsPlace}`}>
          {social}
          {languageSwitch}
        </div>
        <BookButton pathname={pathname} label={bookLabel} />
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          aria-label={open ? menuLabels.close : menuLabels.open}
          onClick={() => setOpen(!open)}
          className="inline-flex size-[min(2.75rem,48px)] items-center justify-center rounded-full max-sm:-mr-2 nav:hidden"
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
        className="absolute inset-x-0 top-full border-b border-line bg-white px-5 pt-2 pb-7 sm:px-8 nav:hidden"
      >
        <ul>
          {items.map((link) => (
            <li key={link.href}>
              <Link
                href={link.href}
                prefetch
                aria-current={link.current ? 'page' : undefined}
                className="flex min-h-14 origin-left items-center border-b border-line font-display text-[22px] leading-tight font-semibold aria-[current=page]:text-accent-mid has-data-pending:text-accent-mid"
              >
                {link.label}
                <Pending />
              </Link>
            </li>
          ))}
        </ul>
        <div className="mt-5 -ml-2 flex items-center gap-3">
          {languageSwitch}
          {social}
        </div>
      </nav>
    </>
  )
}
