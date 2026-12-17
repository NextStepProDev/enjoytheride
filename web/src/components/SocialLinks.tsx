import type { Locale } from '@/i18n/config'
import { getSiteConfig } from '@/lib/content'
import { webUrl } from '@/lib/pageContent'

/**
 * Instagram and Facebook from "Ustawienia serwisu" — plain links, never an
 * embedded feed or "like" button: those set tracking cookies, and the site
 * goes without a cookie banner (decided 17.12.2026). Nothing when neither is filled in.
 */
export async function SocialLinks({
  lang,
  className,
  label,
}: {
  lang: Locale
  className?: string
  /** Wraps the list in a `<nav>` with this name — none at all when there are no links. */
  label?: string
}) {
  const { instagram, facebook } = await getSiteConfig(lang)
  const links = [
    ['Instagram', webUrl(instagram)],
    ['Facebook', webUrl(facebook)],
  ].filter((link): link is [string, string] => Boolean(link[1]))
  if (links.length === 0) return null
  const list = (
    <ul className={className}>
      {links.map(([name, href]) => (
        <li key={name}>
          <a href={href} rel="noopener" className="underline underline-offset-4">
            {name}
          </a>
        </li>
      ))}
    </ul>
  )
  return label ? <nav aria-label={label}>{list}</nav> : list
}
