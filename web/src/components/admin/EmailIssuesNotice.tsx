'use client'

import { Link, useConfig } from '@payloadcms/ui'
import { useEffect, useState } from 'react'

/** The list's filter for bookings with an email that did not go out and is not handled. */
const OPEN_ISSUES =
  'where[and][0][emailIssue][exists]=true&where[and][1][emailIssueHandled][not_equals]=true'

/**
 * Above the bookings list: "N zapisów z mailem, który nie doszedł — pokaż"
 * (abcwspinania has it as a dashboard tile). The only place Agata would
 * notice a confirmation that never went out — e.g. Brevo's daily limit
 * (300) used up — so she can send it again the next day. Nothing when none.
 */
export function EmailIssuesNotice() {
  const {
    config: {
      routes: { admin, api },
    },
  } = useConfig()
  const [count, setCount] = useState(0)

  useEffect(() => {
    fetch(`${api}/bookings?${OPEN_ISSUES}&limit=0&depth=0`, { credentials: 'include' })
      .then((response) => (response.ok ? response.json() : { totalDocs: 0 }))
      .then((body: { totalDocs?: number }) => setCount(body.totalDocs ?? 0))
      .catch(() => setCount(0))
  }, [api])

  if (count === 0) return null
  const what =
    count === 1
      ? 'zapis'
      : count % 10 >= 2 && count % 10 <= 4 && (count % 100 < 12 || count % 100 > 14)
        ? 'zapisy'
        : 'zapisów'
  return (
    <div
      role="status"
      style={{
        marginBottom: 'var(--base)',
        padding: 'calc(var(--base) * 0.75) var(--base)',
        border: '1px solid var(--theme-error-400)',
        background: 'var(--theme-error-50)',
        borderRadius: 'var(--style-radius-m)',
      }}
    >
      <strong>
        {count} {what} z mailem, który nie doszedł.
      </strong>{' '}
      <Link href={`${admin}/collections/bookings?${OPEN_ISSUES}`}>Pokaż</Link> — w zapisie kliknij
      „Wyślij potwierdzenie ponownie” albo zaznacz „Załatwione”.
    </div>
  )
}
