'use client'

import { useActionState } from 'react'

import type { Dictionary } from '@/i18n/dictionaries/pl'
import { HONEYPOT_FIELD } from '@/lib/formGuard'
import type { NewsletterState } from '@/lib/newsletterAction'

import { withPolicyLink } from './withPolicyLink'

type Action = (state: NewsletterState, form: FormData) => Promise<NewsletterState>

/**
 * The newsletter sign-up in the footer (stage 6). The server action checks
 * everything; works without JavaScript (`useActionState` posts the form).
 * The clause comes from the footer, built by the same function the action
 * stores (rule 16). Texts arrive as props, so every message is in the
 * page's data whatever happened (tests assert rendered elements).
 */
export function NewsletterForm({
  t,
  tooManyAttempts,
  action,
  consentText,
  privacyLink,
}: {
  t: Dictionary['newsletter']
  tooManyAttempts: string
  action: Action
  consentText: string
  privacyLink: { words: string; href: string }
}) {
  const [state, formAction, pending] = useActionState(action, { status: 'idle' })

  if (state.status === 'done') {
    return (
      <p role="status" className="max-w-md font-medium text-on-ink">
        {t.done}
      </p>
    )
  }

  const problem = state.status === 'error' ? state.problem : null
  const message =
    problem === 'tooManyAttempts'
      ? tooManyAttempts
      : problem === 'email'
        ? t.errors.email
        : problem === 'consent'
          ? t.errors.consent
          : problem === 'failed'
            ? t.errors.failed
            : null

  return (
    <form action={formAction} className="flex max-w-md flex-col gap-3">
      <div aria-hidden="true" className="absolute -left-[10000px] h-px w-px overflow-hidden">
        <label htmlFor={`newsletter-${HONEYPOT_FIELD}`}>{t.honeypot}</label>
        <input
          id={`newsletter-${HONEYPOT_FIELD}`}
          name={HONEYPOT_FIELD}
          type="text"
          tabIndex={-1}
          autoComplete="off"
          defaultValue=""
        />
      </div>
      <label htmlFor="newsletter-email" className="sr-only">
        {t.email}
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          id="newsletter-email"
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder={t.email}
          defaultValue={state.status === 'error' ? state.email : ''}
          aria-invalid={problem === 'email' ? true : undefined}
          aria-describedby={message ? 'newsletter-error' : undefined}
          className="min-h-11 min-w-0 flex-1 rounded-field border border-transparent bg-white px-4 py-2.5 text-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent"
        />
        <button type="submit" disabled={pending} className="btn-sky whitespace-nowrap">
          {pending ? t.sending : t.submit}
        </button>
      </div>
      <label className="flex items-start gap-3 text-xs leading-snug text-on-ink-muted">
        <input
          type="checkbox"
          name="consent"
          required
          aria-invalid={problem === 'consent' ? true : undefined}
          className="mt-0.5 size-4 shrink-0 accent-sky"
        />
        <span>
          {withPolicyLink(
            consentText,
            privacyLink,
            'text-on-ink underline underline-offset-4 hover:text-accent-light',
          )}
        </span>
      </label>
      {message && (
        <p id="newsletter-error" role="alert" className="text-sm font-semibold text-accent-light">
          {message}
        </p>
      )}
    </form>
  )
}
