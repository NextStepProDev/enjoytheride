'use client'

import { Button, useConfig, useDocumentInfo } from '@payloadcms/ui'
import { useRouter } from 'next/navigation'
import { useState } from 'react'

/**
 * "Wyślij potwierdzenie ponownie" — under "Mail, który nie doszedł" on a
 * booking. Calls the collection's endpoint (`Bookings.ts`), which sends the
 * participant's confirmation again, in their language, and on success ticks
 * "Załatwione". Then the form reloads, so the note shows the new line.
 */
export function ResendConfirmation() {
  const { id } = useDocumentInfo()
  const {
    config: {
      routes: { api },
    },
  } = useConfig()
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  if (!id) return null

  const send = async () => {
    setBusy(true)
    setMessage(null)
    try {
      const response = await fetch(`${api}/bookings/${id}/resend-confirmation`, {
        method: 'POST',
        credentials: 'include',
      })
      const body = (await response.json().catch(() => ({}))) as { message?: string }
      setMessage(body.message ?? (response.ok ? 'Wysłane.' : 'Nie udało się wysłać.'))
      if (response.ok) router.refresh()
    } catch {
      setMessage('Brak połączenia z serwerem.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div style={{ marginBottom: 'var(--base)' }}>
      <Button buttonStyle="secondary" size="small" disabled={busy} onClick={send}>
        {busy ? 'Wysyłam…' : 'Wyślij potwierdzenie ponownie'}
      </Button>
      {message && (
        <p role="status" style={{ marginTop: 'calc(var(--base) / 2)' }}>
          {message}
        </p>
      )}
    </div>
  )
}
