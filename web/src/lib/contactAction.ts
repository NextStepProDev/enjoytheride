'use server'

import { getPayload } from 'payload'
import config from '@payload-config'

import { hasLocale } from '@/i18n/config'
import { actionAllowed, contactAllowed, visitorMailAllowed } from '@/lib/actionLimit'
import { contactConsentForStorage } from '@/lib/consent'
import { checkContact, type ContactCheck, type ContactValues } from '@/lib/contactForm'
import { notifyOwnerOfMessage, saveContactMessage } from '@/lib/contactService'
import { getSiteConfig } from '@/lib/content'
import { judgeForm } from '@/lib/formGuard'

export type ContactState =
  | { status: 'idle' }
  | {
      status: 'error'
      /** A message for the whole form (dictionary key), or none when fields carry the errors. */
      problem: 'tooManyAttempts' | 'failed' | 'tooFast' | null
      errors: ContactCheck['errors']
      /**
       * What was typed, sent back: React 19 resets a form after every action,
       * failed ones too — without this one wrong field wiped the whole
       * message (abcwspinania, 02.10.2026). The consent box comes back as it was.
       */
      values: Partial<ContactValues> & { consent?: boolean }
    }
  | { status: 'sent'; email: string }

/**
 * The contact form's action (`components/ContactForm.tsx`, rule 44). `lang`
 * is bound by the page — but a bound argument travels with the request, so
 * it is checked here like anything else the browser sends.
 *
 * Order, as the booking's: the rate limit (it sends Agata an email —
 * CLAUDE.md, "Emails"), the bot traps, the fields, the contact budget, the
 * save; the email only after the save.
 */
export async function sendContactMessage(
  lang: string,
  _previous: ContactState,
  form: FormData,
): Promise<ContactState> {
  const read = (name: string) => form.get(name)
  const kept = () => ({ ...checkContact(read).values, consent: form.get('consent') === 'on' })
  const fail = (problem: 'tooManyAttempts' | 'failed' | 'tooFast'): ContactState => ({
    status: 'error',
    problem,
    errors: {},
    values: kept(),
  })
  if (!(await actionAllowed())) return fail('tooManyAttempts')
  const locale = hasLocale(lang) ? lang : 'pl'

  // A bot gets the same "thank you" as a person and nothing is saved or
  // sent (`lib/formGuard.ts`) — except "too fast", which may be a person
  // with autofill: asked to send again, with everything kept.
  const verdict = judgeForm(read, process.env.PAYLOAD_SECRET ?? '', Date.now())
  if (verdict === 'tooFast') return fail('tooFast')
  if (verdict !== 'person') {
    console.warn(`contact form: bot caught (${verdict})`)
    return { status: 'sent', email: checkContact(read).values.email }
  }

  const check = checkContact(read)
  if (Object.keys(check.errors).length > 0) {
    return { status: 'error', problem: null, errors: check.errors, values: kept() }
  }
  if (!(await contactAllowed())) return fail('tooManyAttempts')

  try {
    const payload = await getPayload({ config })
    // The clause is built again HERE, from the panel's company details —
    // never taken from the request (rule 16).
    const siteConfig = await getSiteConfig(locale)
    const message = await saveContactMessage(payload, {
      check,
      locale,
      consentText: contactConsentForStorage(locale, siteConfig.company),
    })
    // Over the site-wide daily cap only the EMAIL is left out: the message is
    // in the panel, with a note. Refusing it would let a flood silence everyone.
    await notifyOwnerOfMessage(payload, message, visitorMailAllowed())
    return { status: 'sent', email: check.values.email }
  } catch (error) {
    // Never the error's text to the visitor — it can hold a piece of a query.
    console.error('contact message failed', error)
    return fail('failed')
  }
}
