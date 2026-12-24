'use client'

import { useActionState, useState } from 'react'

import type { Dictionary } from '@/i18n/dictionaries/pl'
import type { ContactState } from '@/lib/contactAction'
import {
  CONTACT_MAX_LENGTH,
  CONTACT_TOPICS,
  type ContactTextField,
  type ContactTopic,
} from '@/lib/contactForm'
import { HONEYPOT_FIELD, STAMP_FIELD } from '@/lib/formGuard'

import { KeptSelect } from './KeptSelect'
import { useRevealOnError } from './useRevealOnError'
import { withPolicyLink } from './withPolicyLink'

type Texts = Dictionary['contactForm']
type Action = (state: ContactState, form: FormData) => Promise<ContactState>

const INPUT =
  'w-full rounded-field border border-line bg-white px-4 py-3 text-[17px] aria-invalid:border-danger aria-invalid:ring-1 aria-invalid:ring-danger focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent'

/**
 * Every id carries this prefix: an id is unique in the whole DOCUMENT, and
 * a bare `message` or `email` would one day meet another element's — a
 * `label[for]` then binds to the first one and the field loses its name
 * (measured in abcwspinania). The footer's newsletter form has its own.
 */
const ID = 'contact-'

const AUTOCOMPLETE: Record<ContactTextField, string> = {
  name: 'name',
  email: 'email',
  phone: 'tel',
  message: 'off',
}

/**
 * The contact form (rule 44; from abcwspinania's `/kontakt`). The server
 * action checks everything (`checkContact`); the browser's `required` only
 * saves a round trip. Works without JavaScript — `useActionState` posts the
 * form and renders the answer — except that the trip list follows the topic
 * only with it; without, it shows when the page opened on a trip.
 *
 * The clause comes from the page, built by the function the action stores
 * (rule 16) — this component never builds it.
 */
export function ContactForm({
  t,
  tooManyAttempts,
  action,
  consentText,
  privacyLink,
  trips,
  initialTrip,
  stamp,
}: {
  t: Texts
  tooManyAttempts: string
  action: Action
  consentText: string
  privacyLink: { words: string; href: string }
  /** The upcoming trips in this language — "Który wyjazd?". */
  trips: { id: number; label: string }[]
  /** The trip whose page the visitor came from (`?wyjazd=`), preselected. */
  initialTrip: number | null
  /** When the page was rendered, signed (`lib/formGuard.ts`). */
  stamp: string
}) {
  const [state, formAction, pending] = useActionState(action, { status: 'idle' })
  const summaryRef = useRevealOnError(state.status === 'error', state)
  const values = state.status === 'error' ? state.values : {}
  const startTopic: ContactTopic | '' = values.topic ?? (initialTrip ? 'trip' : '')
  // The trip list shows only for the topic "trip": it follows the select,
  // and the topic sent back after a refused send (React's "adjust state
  // when a prop changes", as in abcwspinania).
  const [topic, setTopic] = useState(startTopic)
  const [answered, setAnswered] = useState(state)
  if (answered !== state) {
    setAnswered(state)
    setTopic(startTopic)
  }

  if (state.status === 'sent') {
    return (
      <div role="status" className="rounded-card bg-surface p-8">
        <h2 className="text-[28px] leading-tight">{t.sentTitle}</h2>
        <p className="mt-4 text-lg">{t.sent.replace('{email}', state.email)}</p>
      </div>
    )
  }

  const errors = state.status === 'error' ? state.errors : {}
  const problem = state.status === 'error' ? state.problem : null
  const hasFieldErrors = Object.keys(errors).length > 0

  const field = (name: ContactTextField, type = 'text', optional = false) => {
    const id = `${ID}${name}`
    const error = errors[name]
    const hint = name in t.hints ? t.hints[name as keyof Texts['hints']] : null
    const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ')
    const common = {
      id,
      name,
      defaultValue: values[name] ?? '',
      required: !optional,
      maxLength: CONTACT_MAX_LENGTH[name],
      autoComplete: AUTOCOMPLETE[name],
      'aria-invalid': error ? true : undefined,
      'aria-describedby': describedBy || undefined,
      className: INPUT,
    }
    return (
      <div className="flex flex-col gap-1.5">
        <label htmlFor={id} className="font-medium">
          {t.fields[name]}
        </label>
        {hint && (
          <p id={`${id}-hint`} className="text-[15px] text-muted">
            {hint}
          </p>
        )}
        {name === 'message' ? <textarea {...common} rows={6} /> : <input {...common} type={type} />}
        {error && (
          <p id={`${id}-error`} className="text-[15px] font-medium text-danger">
            {t.errors[error]}
          </p>
        )}
      </div>
    )
  }

  return (
    <form action={formAction} className="flex flex-col gap-6">
      <input type="hidden" name={STAMP_FIELD} value={stamp} />
      {/* The honeypot: off-screen and hidden from screen readers; a person
          never fills it, a simple bot does (`lib/formGuard.ts`). */}
      <div aria-hidden="true" className="absolute -left-[10000px] h-px w-px overflow-hidden">
        <label htmlFor={`${ID}${HONEYPOT_FIELD}`}>{t.honeypot}</label>
        <input
          id={`${ID}${HONEYPOT_FIELD}`}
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
            : problem === 'failed'
              ? t.failed
              : problem === 'tooFast'
                ? t.tooFast
                : t.errorSummary}
        </p>
      )}

      <div className="grid gap-5 sm:grid-cols-2">
        {field('name')}
        {field('email', 'email')}
        {field('phone', 'tel', true)}
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${ID}topic`} className="font-medium">
            {t.topic}
          </label>
          <KeptSelect
            id={`${ID}topic`}
            name="topic"
            kept={startTopic}
            onChange={(event) => setTopic(event.target.value as ContactTopic | '')}
            className={`${INPUT} sm:mt-auto`}
          >
            <option value="">{t.topicChoose}</option>
            {CONTACT_TOPICS.map((value) => (
              <option key={value} value={value}>
                {t.topics[value]}
              </option>
            ))}
          </KeptSelect>
        </div>
      </div>

      {/* `hidden`, not left out: it keeps its choice while the topic changes. */}
      <div className="flex flex-col gap-1.5" hidden={topic !== 'trip'}>
        <label htmlFor={`${ID}trip`} className="font-medium">
          {t.trip}
        </label>
        <KeptSelect
          id={`${ID}trip`}
          name="trip"
          kept={values.trip ?? (initialTrip ? String(initialTrip) : '')}
          className={INPUT}
        >
          <option value="">{t.tripChoose}</option>
          {trips.map((trip) => (
            <option key={trip.id} value={trip.id}>
              {trip.label}
            </option>
          ))}
        </KeptSelect>
      </div>

      {field('message')}

      <div className="flex flex-col gap-1.5">
        <label className="flex items-start gap-3">
          <input
            type="checkbox"
            name="consent"
            required
            defaultChecked={values.consent === true}
            aria-invalid={errors.consent ? true : undefined}
            aria-describedby={errors.consent ? `${ID}consent-error` : undefined}
            className="mt-1 size-5 shrink-0 accent-accent"
          />
          {/* The whole clause beside the box, not behind a link; the same
              text goes into the database with the message. */}
          <span className="text-[15px] leading-relaxed">
            {withPolicyLink(consentText, privacyLink)}
          </span>
        </label>
        {errors.consent && (
          <p id={`${ID}consent-error`} className="pl-8 text-[15px] font-medium text-danger">
            {t.errors[errors.consent]}
          </p>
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
