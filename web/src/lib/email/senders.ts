/**
 * Senders of their own, on the site's domain — Brevo accepts any address on
 * the authenticated domain, and none of them needs a mailbox behind it
 * (replies go where `replyTo` says). Pure: reads only `process.env`.
 *
 * - the newsletter, from `newsletter@` (`NEWSLETTER_FROM`): "spam" clicks on
 *   a promotion do not weigh on the address booking emails come from;
 * - the contact form's notices to Agata, from `kontakt@` (`CONTACT_FROM`):
 *   in her inbox a question from the site is told apart from a booking at a
 *   glance, and a filter can label it (the name chosen 19.12.2026).
 *
 * Without `EMAIL_FROM` (local, CI) and no explicit address: `undefined`, so
 * the adapter's default sender.
 */
export type Sender = { address: string; name: string }

function ownSender(explicit: string | undefined, localPart: string): Sender | undefined {
  const domain = process.env.EMAIL_FROM?.split('@')[1]?.trim()
  const address = explicit?.trim() || (domain ? `${localPart}@${domain}` : '')
  if (!address) return undefined
  return { address, name: process.env.EMAIL_FROM_NAME?.trim() || 'Enjoy the Ride' }
}

export function newsletterSender(): Sender | undefined {
  return ownSender(process.env.NEWSLETTER_FROM, 'newsletter')
}

export function contactSender(): Sender | undefined {
  return ownSender(process.env.CONTACT_FROM, 'kontakt')
}
