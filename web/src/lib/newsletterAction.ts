'use server'

import { redirect } from 'next/navigation'
import { getPayload } from 'payload'
import config from '@payload-config'

import { hasLocale, localePath, type Locale } from '@/i18n/config'
import { actionAllowed, subscribeAllowed, visitorMailAllowed } from '@/lib/actionLimit'
import { looksLikeEmail } from '@/lib/bookingForm'
import { normalizeEmail } from '@/lib/bookings'
import { getSiteConfig } from '@/lib/content'
import { HONEYPOT_FIELD } from '@/lib/formGuard'
import { confirmSubscription, subscribe, unsubscribeByToken } from '@/lib/newsletter'
import { NEWSLETTER_CONFIRM, NEWSLETTER_UNSUBSCRIBE } from '@/lib/seo'

export type NewsletterState =
  | { status: 'idle' }
  | { status: 'done' }
  | {
      status: 'error'
      problem: 'email' | 'consent' | 'failed' | 'tooManyAttempts'
      email: string
    }

/**
 * The footer's sign-up form (stage 6, 18.12.2026). Every action that sends
 * email asks `actionAllowed()` first (CLAUDE.md "Emails"); the answer is the
 * same "check your inbox" whatever the address's state (`lib/newsletter.ts`).
 *
 * Only the honeypot from `lib/formGuard.ts`, not the signed render time: the
 * footer sits on cached (ISR) pages, where a stamp could be older than the
 * secret it was signed with — a person dropped in silence. The double
 * opt-in is the real guard: a bot's address gets one email and never a
 * newsletter.
 */
export async function signUpNewsletter(
  lang: string,
  _previous: NewsletterState,
  form: FormData,
): Promise<NewsletterState> {
  const typed = form.get('email')
  const email = typeof typed === 'string' ? normalizeEmail(typed) : ''
  if (!(await actionAllowed())) return { status: 'error', problem: 'tooManyAttempts', email }
  if (!hasLocale(lang)) return { status: 'error', problem: 'failed', email }

  const trap = form.get(HONEYPOT_FIELD)
  if (typeof trap === 'string' && trap.trim() !== '') {
    console.warn('newsletter form: bot caught (honeypot)')
    return { status: 'done' }
  }
  if (!looksLikeEmail(email)) return { status: 'error', problem: 'email', email }
  if (form.get('consent') !== 'on') return { status: 'error', problem: 'consent', email }
  // Each sign-up sends an email: its own budget, and the site-wide daily cap.
  if (!(await subscribeAllowed()) || !visitorMailAllowed()) {
    return { status: 'error', problem: 'tooManyAttempts', email }
  }

  try {
    const [payload, siteConfig] = await Promise.all([getPayload({ config }), getSiteConfig(lang)])
    // The clause is built again here, never taken from the request (rule 16).
    await subscribe(payload, email, lang, siteConfig.company)
    return { status: 'done' }
  } catch (error) {
    console.error('newsletter sign-up failed', error)
    return { status: 'error', problem: 'failed', email }
  }
}

/**
 * The two buttons behind the links in the emails. Plain form actions ending
 * in a redirect, so they work without JavaScript; the result travels in the
 * address (`?result=`), not the token — a shared page leaks nothing.
 *
 * A BUTTON, not the link alone: mail scanners open every link in an email
 * before the person does, and would give or withdraw consent in their name.
 */
function readLang(form: FormData): Locale {
  const lang = form.get('lang')
  return typeof lang === 'string' && hasLocale(lang) ? lang : 'pl'
}

export async function confirmNewsletter(form: FormData): Promise<void> {
  const lang = readLang(form)
  let result = 'invalid'
  try {
    const payload = await getPayload({ config })
    result = await confirmSubscription(payload, String(form.get('token') ?? ''))
  } catch (error) {
    console.error('newsletter confirmation failed', error)
    result = 'error'
  }
  redirect(`${localePath(lang, NEWSLETTER_CONFIRM[lang])}?result=${result}`)
}

export async function unsubscribeNewsletter(form: FormData): Promise<void> {
  const lang = readLang(form)
  let result = 'invalid'
  try {
    const payload = await getPayload({ config })
    result = (await unsubscribeByToken(payload, String(form.get('token') ?? '')))
      ? 'done'
      : 'invalid'
  } catch (error) {
    console.error('newsletter unsubscribe failed', error)
    result = 'error'
  }
  redirect(`${localePath(lang, NEWSLETTER_UNSUBSCRIBE[lang])}?result=${result}`)
}
