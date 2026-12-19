'use client'

import { Link, useConfig } from '@payloadcms/ui'
import { useEffect, useState } from 'react'

/** The list's filter for messages nobody has dealt with yet. */
const NEW = 'where[status][equals]=new'

/** "nowa wiadomość / nowe wiadomości / nowych wiadomości". */
function newMessages(count: number): string {
  if (count === 1) return 'nowa wiadomość'
  const few = count % 10 >= 2 && count % 10 <= 4 && (count % 100 < 12 || count % 100 > 14)
  return few ? 'nowe wiadomości' : 'nowych wiadomości'
}

/**
 * Above the messages list: "N nowych wiadomości — pokaż" (rule 44). Agata
 * also gets an email per message, but an email can fail (Brevo's daily
 * limit) or drown in the inbox — this count cannot. Nothing when none.
 */
export function NewMessagesNotice() {
  const {
    config: {
      routes: { admin, api },
    },
  } = useConfig()
  const [count, setCount] = useState(0)

  useEffect(() => {
    fetch(`${api}/messages?${NEW}&limit=0&depth=0`, { credentials: 'include' })
      .then((response) => (response.ok ? response.json() : { totalDocs: 0 }))
      .then((body: { totalDocs?: number }) => setCount(body.totalDocs ?? 0))
      .catch(() => setCount(0))
  }, [api])

  if (count === 0) return null
  return (
    <div
      role="status"
      style={{
        marginBottom: 'var(--base)',
        padding: 'calc(var(--base) * 0.75) var(--base)',
        border: '1px solid var(--theme-elevation-150)',
        background: 'var(--theme-elevation-50)',
        borderRadius: 'var(--style-radius-m)',
      }}
    >
      <strong>
        {count} {newMessages(count)}.
      </strong>{' '}
      <Link href={`${admin}/collections/messages?${NEW}`}>Pokaż</Link> — po odpowiedzi zmień status
      na „załatwiona”.
    </div>
  )
}
