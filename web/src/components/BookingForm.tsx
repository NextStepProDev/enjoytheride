'use client'

import { useActionState, type ReactNode } from 'react'

import type { Dictionary } from '@/i18n/dictionaries/pl'
import type { BookingState } from '@/lib/bookingAction'
import { BOOKING_SOURCES } from '@/lib/bookings'
import { MAX_LENGTH, type TextField } from '@/lib/bookingForm'
import { HONEYPOT_FIELD, STAMP_FIELD } from '@/lib/formGuard'

import { useRevealOnError } from './useRevealOnError'
import { withPolicyLink } from './withPolicyLink'

type Texts = Dictionary['booking']
type Action = (state: BookingState, form: FormData) => Promise<BookingState>

const INPUT =
  'w-full rounded-field border border-line bg-white px-4 py-3 text-[17px] aria-invalid:border-danger aria-invalid:ring-1 aria-invalid:ring-danger focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent'

/** What the browser may fill in for each field. */
const AUTOCOMPLETE: Record<TextField, string> = {
  firstName: 'given-name',
  lastName: 'family-name',
  email: 'email',
  phone: 'tel',
  birthDate: 'bday',
  street: 'street-address',
  postalCode: 'postal-code',
  city: 'address-level2',
  country: 'country-name',
  companion: 'off',
  message: 'off',
}

/**
 * The booking form. The server action checks everything (`checkBooking`);
 * the browser's `required` only saves a round trip. Works without
 * JavaScript too — `useActionState` posts the form and renders the answer.
 *
 * The consent's text comes from the page, built by the same function the
 * action stores (rule 16) — this component never builds it.
 */
export function BookingForm({
  t,
  tooManyAttempts,
  action,
  consentText,
  privacyLink,
  termsHref,
  sfiHref,
  stamp,
}: {
  t: Texts
  tooManyAttempts: string
  action: Action
  consentText: string
  /** The words of the clause that link to the privacy policy (`PRIVACY_LINK_TEXT`). */
  privacyLink: { words: string; href: string }
  /** The terms of participation, when published — otherwise no box. */
  termsHref: string | null
  /** The Standard Information Form, when published — otherwise no box. */
  sfiHref: string | null
  /** When the page was rendered, signed (`lib/formGuard.ts`). */
  stamp: string
}) {
  const [state, formAction, pending] = useActionState(action, { status: 'idle' })
  const summaryRef = useRevealOnError(state.status === 'error', state)

  if (state.status === 'done') {
    return (
      <div role="status" className="rounded-card bg-surface p-8">
        <h2 className="text-[28px] leading-tight">{t.doneTitle}</h2>
        <p className="mt-4 text-lg">{t.done.replace('{email}', state.email)}</p>
      </div>
    )
  }

  const errors = state.status === 'error' ? state.errors : {}
  const values = state.status === 'error' ? state.values : {}
  const problem = state.status === 'error' ? state.problem : null
  const hasFieldErrors = Object.keys(errors).length > 0

  const field = (name: TextField, type = 'text', optional = false) => {
    const error = errors[name]
    const hint = name in t.hints ? t.hints[name as keyof Texts['hints']] : null
    const describedBy = [hint && `${name}-hint`, error && `${name}-error`].filter(Boolean).join(' ')
    const multiline = name === 'message' || name === 'companion'
    const common = {
      id: name,
      name,
      defaultValue: values[name] ?? '',
      required: !optional,
      maxLength: MAX_LENGTH[name],
      autoComplete: AUTOCOMPLETE[name],
      'aria-invalid': error ? true : undefined,
      'aria-describedby': describedBy || undefined,
      className: INPUT,
    }
    return (
      <div className="flex flex-col gap-1.5">
        <label htmlFor={name} className="font-medium">
          {t.fields[name]}
        </label>
        {hint && (
          <p id={`${name}-hint`} className="text-[15px] text-muted">
            {hint}
          </p>
        )}
        {multiline ? (
          <textarea {...common} rows={name === 'message' ? 4 : 2} />
        ) : (
          <input {...common} type={type} />
        )}
        {error && (
          <p id={`${name}-error`} className="text-[15px] font-medium text-danger">
            {t.errors[error]}
          </p>
        )}
      </div>
    )
  }

  const box = (name: 'consent' | 'terms' | 'sfi', label: ReactNode) => (
    <div className="flex flex-col gap-1.5">
      <label className="flex items-start gap-3">
        <input
          type="checkbox"
          name={name}
          required
          aria-invalid={errors[name] ? true : undefined}
          aria-describedby={errors[name] ? `${name}-error` : undefined}
          className="mt-1 size-5 shrink-0 accent-accent"
        />
        <span className="text-[15px] leading-relaxed">{label}</span>
      </label>
      {errors[name] && (
        <p id={`${name}-error`} className="pl-8 text-[15px] font-medium text-danger">
          {t.errors[errors[name]!]}
        </p>
      )}
    </div>
  )

  return (
    <form action={formAction} className="flex flex-col gap-10">
      <input type="hidden" name={STAMP_FIELD} value={stamp} />
      {/* The honeypot: off-screen and hidden from screen readers; a person
          never fills it, a simple bot does (`lib/formGuard.ts`). */}
      <div aria-hidden="true" className="absolute -left-[10000px] h-px w-px overflow-hidden">
        <label htmlFor={HONEYPOT_FIELD}>{t.honeypot}</label>
        <input
          id={HONEYPOT_FIELD}
          name={HONEYPOT_FIELD}
          type="text"
          tabIndex={-1}
          autoComplete="off"
          defaultValue=""
        />
      </div>
      {(problem || hasFieldErrors) && (
        <p
          ref={summaryRef}
          role="alert"
          tabIndex={-1}
          className="scroll-mt-28 rounded-card border-l-4 border-danger bg-surface p-5 font-medium text-danger outline-none"
        >
          {problem === 'tooManyAttempts'
            ? tooManyAttempts
            : problem === 'closed'
              ? t.closed
              : problem === 'failed'
                ? t.failed
                : problem === 'tooFast'
                  ? t.tooFast
                  : t.errorSummary}
        </p>
      )}

      <fieldset className="flex flex-col gap-5">
        <legend className="mb-5 font-display text-[22px] font-bold">{t.person}</legend>
        <div className="grid gap-5 sm:grid-cols-2">
          {field('firstName')}
          {field('lastName')}
          {field('email', 'email')}
          {field('phone', 'tel')}
        </div>
        <div className="sm:max-w-xs">{field('birthDate', 'date')}</div>
      </fieldset>

      <fieldset className="flex flex-col gap-5">
        <legend className="mb-1 font-display text-[22px] font-bold">{t.address}</legend>
        <p className="mb-2 text-[15px] text-muted">{t.addressHint}</p>
        {field('street')}
        <div className="grid gap-5 sm:grid-cols-[1fr_2fr_2fr]">
          {field('postalCode')}
          {field('city')}
          {field('country')}
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-5">
        <legend className="mb-5 font-display text-[22px] font-bold">{t.more}</legend>
        {field('companion', 'text', true)}
        <div className="flex flex-col gap-1.5 sm:max-w-sm">
          <label htmlFor="source" className="font-medium">
            {t.source}
          </label>
          <select id="source" name="source" defaultValue={values.source ?? ''} className={INPUT}>
            <option value="">{t.sourceChoose}</option>
            {BOOKING_SOURCES.map((source) => (
              <option key={source} value={source}>
                {t.sources[source]}
              </option>
            ))}
          </select>
        </div>
        {field('message', 'text', true)}
      </fieldset>

      <div className="flex flex-col gap-4">
        {box('consent', withPolicyLink(consentText, privacyLink))}
        {termsHref &&
          box(
            'terms',
            <>
              {t.termsBefore}
              <a
                href={termsHref}
                target="_blank"
                className="text-accent-dark underline underline-offset-4"
              >
                {t.termsLink}
              </a>
              {t.termsAfter}
            </>,
          )}
        {sfiHref &&
          box(
            'sfi',
            <>
              {t.sfiBefore}
              <a
                href={sfiHref}
                target="_blank"
                className="text-accent-dark underline underline-offset-4"
              >
                {t.sfiLink}
              </a>
              {t.sfiAfter}
            </>,
          )}
      </div>

      <div>
        <button type="submit" disabled={pending} className="btn">
          {pending ? t.sending : t.submit}
        </button>
      </div>
    </form>
  )
}
