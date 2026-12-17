import type { Locale } from '@/i18n/config'
import { getSiteConfig } from '@/lib/content'
import { webUrl } from '@/lib/pageContent'

const ICONS = {
  Instagram: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="0.8" fill="currentColor" />
    </>
  ),
  Facebook: (
    <path d="M15 3h-2.5A3.5 3.5 0 0 0 9 6.5V10H6.5v3.5H9V21h3.5v-7.5H15l.5-3.5h-3V7a1 1 0 0 1 1-1H15z" />
  ),
}

/**
 * Instagram and Facebook from "Ustawienia serwisu" — plain links, never an
 * embedded feed or "like" button: those set tracking cookies, and the site
 * goes without a cookie banner (decided 17.12.2026). Each link shows an icon
 * AND the network's name (an icon alone is a guess for some visitors).
 * Nothing when neither is filled in.
 */
export async function SocialLinks({
  lang,
  className,
  label,
  heading,
}: {
  lang: Locale
  className?: string
  /** Wraps the list in a `<nav>` with this name — none at all when there are no links. */
  label?: string
  /** A visible heading above the list, inside the `<nav>`; dropped with it. */
  heading?: React.ReactNode
}) {
  const { instagram, facebook } = await getSiteConfig(lang)
  const links = (
    [
      ['Instagram', webUrl(instagram)],
      ['Facebook', webUrl(facebook)],
    ] as const
  ).filter((link): link is [keyof typeof ICONS, string] => Boolean(link[1]))
  if (links.length === 0) return null
  const list = (
    <ul className={className}>
      {links.map(([name, href]) => (
        <li key={name}>
          <a
            href={href}
            rel="noopener"
            className="inline-flex min-h-11 items-center gap-3 hover:underline hover:underline-offset-4"
          >
            <span className="flex size-11 shrink-0 items-center justify-center rounded-full border border-current/30">
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                aria-hidden="true"
              >
                {ICONS[name]}
              </svg>
            </span>
            {name}
          </a>
        </li>
      ))}
    </ul>
  )
  return label ? (
    <nav aria-label={label}>
      {heading}
      {list}
    </nav>
  ) : (
    list
  )
}
