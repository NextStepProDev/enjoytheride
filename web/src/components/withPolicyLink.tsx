import type { ReactNode } from 'react'

/**
 * A clause with its words about the privacy policy as a link (the booking
 * form, the newsletter form). The stored text stays plain (rule 16); only
 * the form shows the link. A clause without the words shows as it is.
 */
export function withPolicyLink(
  text: string,
  link: { words: string; href: string },
  className = 'text-accent-dark underline underline-offset-4',
): ReactNode {
  const at = text.indexOf(link.words)
  if (at < 0) return text
  return (
    <>
      {text.slice(0, at)}
      <a href={link.href} target="_blank" className={className}>
        {link.words}
      </a>
      {text.slice(at + link.words.length)}
    </>
  )
}
