'use client'

import { Fragment, useActionState, useEffect, useRef, useState, type ReactNode } from 'react'

import type { Locale } from '@/i18n/config'
import type { Dictionary } from '@/i18n/dictionaries/pl'
import type { BookingState } from '@/lib/bookingAction'
import { BOOKING_SOURCES } from '@/lib/bookings'
import { DEFAULT_PHONE_PREFIX, MAX_LENGTH, PHONE_PREFIXES, type TextField } from '@/lib/bookingForm'
import { depositLabel, depositOf } from '@/lib/deposit'
import {
  extraField,
  extraLabel,
  extraOptionField,
  lacksOption,
  OFFER_FIELD,
  readExtras,
  type ChosenExtra,
  type OfferedExtra,
} from '@/lib/extras'
import { HONEYPOT_FIELD, STAMP_FIELD } from '@/lib/formGuard'
import { formatPrice } from '@/lib/tripFormat'

import { FormDone } from './FormDone'
import { KeptSelect } from './KeptSelect'
import { useRevealOnError } from './useRevealOnError'
import { withPolicyLink } from './withPolicyLink'

type Texts = Dictionary['booking']
type Action = (state: BookingState, form: FormData) => Promise<BookingState>

/** The invoice block: it opens again when any of it was filled or refused. */
const INVOICE_FIELDS = [
  'invoiceName',
  'invoiceStreet',
  'invoicePostalCode',
  'invoiceCity',
  'invoiceNip',
] as const

const INPUT =
  'w-full rounded-field border border-line bg-white px-4 py-3 text-[17px] aria-invalid:border-danger aria-invalid:ring-1 aria-invalid:ring-danger focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent'

/**
 * What the browser may fill in for each field. The birth date is left alone
 * on purpose: its three number fields drew "contact info" suggestions that
 * had nothing to do with a birthday (21.12.2026).
 */
const AUTOCOMPLETE: Record<TextField, string> = {
  firstName: 'given-name',
  lastName: 'family-name',
  email: 'email',
  phonePrefix: 'tel-country-code',
  phone: 'tel-national',
  birthDate: 'off',
  birthDay: 'off',
  birthMonth: 'off',
  birthYear: 'off',
  street: 'address-line1',
  houseNumber: 'off',
  apartmentNumber: 'off',
  postalCode: 'postal-code',
  city: 'address-level2',
  country: 'country-name',
  emergencyName: 'off',
  emergencyPhone: 'off',
  invoiceName: 'organization',
  invoiceStreet: 'off',
  invoicePostalCode: 'off',
  invoiceCity: 'off',
  invoiceNip: 'off',
  discountCode: 'off',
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
  imageConsentText,
  marketingConsentText,
  privacyLink,
  termsHref,
  sfiHref,
  lang,
  price,
  extras,
  offer,
  depositPercent,
  stamp,
  formHref,
}: {
  t: Texts
  tooManyAttempts: string
  action: Action
  consentText: string
  /** The voluntary consents (`imageConsentText`, `newsletterConsentText`) — never required. */
  imageConsentText: string
  marketingConsentText: string
  /** The words of the clause that link to the privacy policy (`PRIVACY_LINK_TEXT`). */
  privacyLink: { words: string; href: string }
  /** The terms of participation, when published — otherwise no box. */
  termsHref: string | null
  /** The Standard Information Form, when published — otherwise no box. */
  sfiHref: string | null
  lang: Locale
  /** The trip's price in PLN; the sum with the extras is counted here as they are ticked. */
  price: number
  /** What the trip offers, with each charge as the page formats it. */
  extras: (OfferedExtra & { charge: string })[]
  /** The price, deposit and extras shown here, for the server to compare (`offerKey`). */
  offer: string
  /** Of the sum with the extras; 0 = no deposit. */
  depositPercent: number
  /** When the page was rendered, signed (`lib/formGuard.ts`). */
  stamp: string
  /** This form's own page, for the next participant. */
  formHref: string
}) {
  const [state, formAction, pending] = useActionState(action, { status: 'idle' })
  const summaryRef = useRevealOnError(state.status === 'error', state)

  // Ticked by now. An answer of the server resets the form to `state.values`,
  // so ticks count only for the answer they were made after.
  const formRef = useRef<HTMLFormElement>(null)
  const [ticked, setTicked] = useState<{ after: BookingState; extras: ChosenExtra[] } | null>(null)
  const readForm = () => {
    if (!formRef.current) return
    const form = new FormData(formRef.current)
    setTicked({ after: state, extras: readExtras((name) => form.get(name), extras) })
  }
  // Boxes ticked before the script came, or restored by the browser on "back".
  useEffect(() => {
    const timer = setTimeout(readForm)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on arrival
  }, [])

  if (state.status === 'done') {
    return (
      <FormDone>
        <h2 className="text-[28px] leading-tight">{t.doneTitle}</h2>
        <p className="mt-4 text-lg">{t.done.replace('{email}', state.email)}</p>
        <p className="mt-8 font-medium">{t.addLead}</p>
        {/* A plain link on purpose: a fresh page brings an empty form, a new
            time stamp and today's price. A <Link> to the same address would
            leave this answer standing. */}
        <a href={formHref} className="btn mt-4 text-base">
          {t.add}
        </a>
      </FormDone>
    )
  }

  const errors = state.status === 'error' ? state.errors : {}
  const values = state.status === 'error' ? state.values : {}
  const problem = state.status === 'error' ? state.problem : null
  const chosen = ticked?.after === state ? ticked.extras : (values.extras ?? [])
  const added = extras.filter((extra) => chosen.some(({ id }) => id === extra.id))
  const total = added.reduce((sum, extra) => sum + extra.price, price)
  const hasFieldErrors = Object.keys(errors).length > 0

  const field = (
    name: Exclude<TextField, 'phonePrefix' | 'birthDate' | 'birthDay' | 'birthMonth' | 'birthYear'>,
    type = 'text',
    optional = false,
  ) => {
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

  const optionalBox = (name: 'image' | 'marketing', label: ReactNode) => (
    <label className="flex items-start gap-3">
      <input
        type="checkbox"
        name={name}
        defaultChecked={values[name] === true}
        className="mt-1 size-5 shrink-0 accent-accent"
      />
      <span className="text-[15px] leading-relaxed">{label}</span>
    </label>
  )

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
    <form ref={formRef} action={formAction} className="flex flex-col gap-10">
      <input type="hidden" name={STAMP_FIELD} value={stamp} />
      <input type="hidden" name={OFFER_FIELD} value={offer} />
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
          className="rounded-card border-l-4 border-danger bg-surface p-5 font-medium text-danger outline-none"
        >
          {problem === 'tooManyAttempts'
            ? tooManyAttempts
            : problem === 'closed'
              ? t.closed
              : problem === 'failed'
                ? t.failed
                : problem === 'tooFast'
                  ? t.tooFast
                  : problem === 'changed'
                    ? t.changed
                    : t.errorSummary}
        </p>
      )}

      <fieldset className="flex flex-col gap-5">
        <legend className="mb-5 font-display text-[22px] font-bold">{t.person}</legend>
        <div className="grid gap-5 sm:grid-cols-2">
          {field('firstName')}
          {field('lastName')}
          {field('email', 'email')}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="phone" className="font-medium">
              {t.fields.phone}
            </label>
            <div className="flex gap-2">
              <KeptSelect
                name="phonePrefix"
                aria-label={t.phonePrefix}
                kept={values.phonePrefix || DEFAULT_PHONE_PREFIX}
                autoComplete={AUTOCOMPLETE.phonePrefix}
                className={`${INPUT.replace('w-full ', '')} shrink-0 px-3`}
              >
                {PHONE_PREFIXES.map((prefix) => (
                  <option key={prefix.code} value={prefix.dial}>
                    {prefix.code} {prefix.dial}
                  </option>
                ))}
              </KeptSelect>
              <input
                id="phone"
                name="phone"
                type="tel"
                required
                defaultValue={values.phone ?? ''}
                maxLength={MAX_LENGTH.phone}
                autoComplete={AUTOCOMPLETE.phone}
                aria-invalid={errors.phone ? true : undefined}
                aria-describedby={errors.phone ? 'phone-hint phone-error' : 'phone-hint'}
                className={`${INPUT} min-w-0 flex-1`}
              />
            </div>
            {/* Below, not above like the others: the field stands beside the e-mail. */}
            <p id="phone-hint" className="text-[15px] text-muted">
              {t.hints.phone}
            </p>
            {errors.phone && (
              <p id="phone-error" className="text-[15px] font-medium text-danger">
                {t.errors.phone}
              </p>
            )}
          </div>
        </div>
        {/* Three plain number fields instead of the browser's date picker, which
            made people click through months to reach a birth year. */}
        <div role="group" aria-labelledby="birthDate-label" className="flex flex-col gap-1.5">
          <span id="birthDate-label" className="font-medium">
            {t.fields.birthDate}
          </span>
          <p id="birthDate-hint" className="text-[15px] text-muted">
            {t.hints.birthDate}
          </p>
          <div className="flex gap-3">
            {(
              [
                ['birthDay', t.fields.birthDay, 'w-20'],
                ['birthMonth', t.fields.birthMonth, 'w-20'],
                ['birthYear', t.fields.birthYear, 'w-28'],
              ] as const
            ).map(([name, label, width]) => (
              <div key={name} className="flex flex-col gap-1.5">
                <label htmlFor={name} className="text-[15px] text-muted">
                  {label}
                </label>
                <input
                  id={name}
                  name={name}
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  required
                  maxLength={MAX_LENGTH[name]}
                  defaultValue={values[name] ?? ''}
                  autoComplete={AUTOCOMPLETE[name]}
                  aria-invalid={errors.birthDate ? true : undefined}
                  aria-describedby={
                    errors.birthDate ? 'birthDate-hint birthDate-error' : 'birthDate-hint'
                  }
                  className={`${INPUT.replace('w-full ', '')} ${width}`}
                />
              </div>
            ))}
          </div>
          {errors.birthDate && (
            <p id="birthDate-error" className="text-[15px] font-medium text-danger">
              {t.errors[errors.birthDate]}
            </p>
          )}
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-5">
        <legend className="mb-1 font-display text-[22px] font-bold">{t.address}</legend>
        <p className="mb-2 text-[15px] text-muted">{t.addressHint}</p>
        <div className="grid items-end gap-5 sm:grid-cols-[3fr_1fr_1fr]">
          {field('street')}
          {field('houseNumber')}
          {field('apartmentNumber', 'text', true)}
        </div>
        <div className="grid gap-5 sm:grid-cols-[1fr_2fr_2fr]">
          {field('postalCode')}
          {field('city')}
          {field('country')}
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-5">
        <legend className="mb-1 font-display text-[22px] font-bold">{t.emergency}</legend>
        <p className="mb-2 text-[15px] text-muted">{t.emergencyHint}</p>
        <div className="grid gap-5 sm:grid-cols-2">
          {field('emergencyName')}
          {field('emergencyPhone', 'tel')}
        </div>
      </fieldset>

      {extras.length > 0 && (
        <fieldset className="flex flex-col gap-3" onChange={readForm}>
          <legend className="mb-1 font-display text-[22px] font-bold">{t.extras}</legend>
          <p className="mb-2 text-[15px] text-muted">{t.extrasLead}</p>
          {extras.map((extra) => {
            const kept = values.extras?.find(({ id }) => id === extra.id)
            const optionField = extraOptionField(extra.id)
            const missing = !!errors.extras && lacksOption(extra, values.extras ?? [])
            return (
              <div
                key={extra.id}
                className="group rounded-card border border-line has-[input:checked]:border-accent has-[input:checked]:bg-surface"
              >
                <label className="flex cursor-pointer items-start gap-3 p-4">
                  <input
                    type="checkbox"
                    name={extraField(extra.id)}
                    defaultChecked={!!kept}
                    className="mt-1 size-5 shrink-0 accent-accent"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="font-medium">{extra.name}</span>
                    {extra.note && (
                      <span className="block text-[15px] text-muted">{extra.note}</span>
                    )}
                  </span>
                  <span className="shrink-0 font-semibold">{extra.charge}</span>
                </label>
                {/* Shown by the tick itself (CSS), so it works without JavaScript.
                    `input:checked`, not `:checked`: a list's chosen option matches that too. */}
                {extra.options.length > 0 && (
                  <div className="hidden flex-col gap-1.5 px-4 pb-4 pl-12 group-has-[input:checked]:flex sm:max-w-sm">
                    <label htmlFor={optionField} className="text-[15px] text-muted">
                      {t.extrasOption}
                    </label>
                    <KeptSelect
                      id={optionField}
                      name={optionField}
                      kept={kept?.option ?? ''}
                      required={chosen.some(({ id }) => id === extra.id)}
                      aria-invalid={missing || undefined}
                      aria-describedby={missing ? `${optionField}-error` : undefined}
                      className={INPUT}
                    >
                      <option value="">{t.extrasChoose}</option>
                      {extra.options.map(({ id, label }) => (
                        <option key={id} value={id}>
                          {label}
                        </option>
                      ))}
                    </KeptSelect>
                    {missing && (
                      <p
                        id={`${optionField}-error`}
                        className="text-[15px] font-medium text-danger"
                      >
                        {t.errors.option}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </fieldset>
      )}

      {/* Invoice details: a native <details> — in the HTML whatever its state
          (rule 8), open again when a refused send had something in it. */}
      <fieldset className="flex flex-col gap-5">
        <legend className="mb-1 font-display text-[22px] font-bold">{t.invoice}</legend>
        <details
          className="rounded-card border border-line p-5"
          open={INVOICE_FIELDS.some((name) => Boolean(values[name]) || errors[name])}
        >
          <summary className="cursor-pointer font-medium">{t.invoiceOpen}</summary>
          <div className="mt-5 flex flex-col gap-5">
            <p className="text-[15px] text-muted">{t.invoiceLead}</p>
            {field('invoiceName', 'text', true)}
            {field('invoiceStreet', 'text', true)}
            <div className="grid gap-5 sm:grid-cols-[1fr_2fr_2fr]">
              {field('invoicePostalCode', 'text', true)}
              {field('invoiceCity', 'text', true)}
              {field('invoiceNip', 'text', true)}
            </div>
          </div>
        </details>
      </fieldset>

      <fieldset className="flex flex-col gap-5">
        <legend className="mb-5 font-display text-[22px] font-bold">{t.more}</legend>
        <div className="sm:max-w-sm">{field('discountCode', 'text', true)}</div>
        {field('companion', 'text', true)}
        <div className="flex flex-col gap-1.5 sm:max-w-sm">
          <label htmlFor="source" className="font-medium">
            {t.source}
          </label>
          <KeptSelect id="source" name="source" kept={values.source ?? ''} className={INPUT}>
            <option value="">{t.sourceChoose}</option>
            {BOOKING_SOURCES.map((source) => (
              <option key={source} value={source}>
                {t.sources[source]}
              </option>
            ))}
          </KeptSelect>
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

      <fieldset className="flex flex-col gap-4">
        <legend className="mb-1 font-display text-[22px] font-bold">{t.consents}</legend>
        <p className="text-[15px] text-muted">{t.consentsLead}</p>
        {optionalBox('image', imageConsentText)}
        {optionalBox('marketing', withPolicyLink(marketingConsentText, privacyLink))}
      </fieldset>

      <section aria-labelledby="summary-title" className="rounded-card bg-surface p-6">
        <h2 id="summary-title" className="font-display text-[22px] font-bold">
          {t.summary}
        </h2>
        <dl className="mt-4 grid grid-cols-[minmax(0,1fr)_auto] gap-x-6 gap-y-2 text-lg sm:max-w-md">
          {added.length > 0 && (
            <>
              <dt className="text-muted">{t.summaryTrip}</dt>
              <dd className="text-right font-medium">{formatPrice(lang, price)}</dd>
              {added.map((extra) => {
                const option = chosen.find(({ id }) => id === extra.id)?.option
                const label = extra.options.find(({ id }) => id === option)?.label
                return (
                  <Fragment key={extra.id}>
                    <dt className="text-muted">{extraLabel(extra.name, label)}</dt>
                    <dd className="text-right font-medium">{extra.charge}</dd>
                  </Fragment>
                )
              })}
            </>
          )}
          <dt className={added.length > 0 ? 'font-semibold' : 'text-muted'}>
            {added.length > 0 ? t.summaryTotal : t.summaryPrice}
          </dt>
          <dd
            aria-live="polite"
            className={`text-right ${added.length > 0 ? 'font-bold' : 'font-medium'}`}
          >
            {formatPrice(lang, total)}
          </dd>
          {depositPercent > 0 && (
            <>
              <dt className="text-muted">{t.summaryDeposit}</dt>
              <dd className="text-right font-medium">
                {depositLabel(lang, {
                  price: total,
                  deposit: depositOf(total, depositPercent),
                  percent: depositPercent,
                })}
              </dd>
            </>
          )}
        </dl>
        <p className="mt-4 text-[15px] text-muted">{t.summaryNote}</p>
      </section>

      <div>
        <button type="submit" disabled={pending} className="btn">
          {pending ? t.sending : t.submit}
        </button>
      </div>
    </form>
  )
}
