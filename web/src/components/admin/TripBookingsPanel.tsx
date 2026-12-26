'use client'

import { Link, useConfig, useDocumentInfo } from '@payloadcms/ui'
import { useEffect, useState } from 'react'

import { ACTIVE_STATUSES } from '@/lib/bookings'

/** `unpaid` = "zgłoszony": a place, nothing paid yet — not "waiting for the
 * deposit", a trip may have none. */
type Counts = { taken: number; unpaid: number; waitlist: number; cancelled: number }

/**
 * Above the trip's "Zapisani" table: how many places are taken, links to the
 * bookings list filtered to this trip (all / nothing paid yet / the waiting
 * list), and the participant list for Excel (`lib/tripExport.ts`).
 *
 * Links in the list's own `where[and][N]` form, one field per condition —
 * the form the list's filter shows in full (abcwspinania, 24.10.2026).
 */
export function TripBookingsPanel() {
  const {
    config: {
      routes: { admin, api },
    },
  } = useConfig()
  const { id, savedDocumentData } = useDocumentInfo()
  const [counts, setCounts] = useState<Counts | null>(null)
  const places = Number(savedDocumentData?.places) || 0

  useEffect(() => {
    if (!id) return
    const count = (statuses: readonly string[]) =>
      fetch(
        `${api}/bookings?where[and][0][trip][equals]=${id}&where[and][1][status][in]=${statuses.join(',')}&limit=0&depth=0`,
        { credentials: 'include' },
      )
        // A failed count hides the line — a "0 z 12" from an error would read
        // as an empty trip.
        .then((response) => {
          if (!response.ok) throw new Error(`bookings count: ${response.status}`)
          return response.json() as Promise<{ totalDocs?: number }>
        })
        .then((body) => body.totalDocs ?? 0)
    Promise.all([count(ACTIVE_STATUSES), count(['new']), count(['waitlist']), count(['cancelled'])])
      .then(([taken, unpaid, waitlist, cancelled]) =>
        setCounts({ taken, unpaid, waitlist, cancelled }),
      )
      .catch(() => setCounts(null))
  }, [api, id])

  if (!id) return <p>Zapisy pojawią się tu po zapisaniu wyjazdu.</p>

  const list = (status?: string) =>
    `${admin}/collections/bookings?where[and][0][trip][equals]=${id}` +
    (status ? `&where[and][1][status][equals]=${status}` : '') +
    '&sort=createdAt&limit=100'

  return (
    <div style={{ marginBottom: 'calc(var(--base) * 1.5)' }}>
      {counts && (
        <p style={{ fontSize: 16, marginBottom: 8 }}>
          <strong>
            Zajęte miejsca: {counts.taken} z {places}
          </strong>
          {counts.taken > places ? ' (ponad limit)' : ''}
          {' · '}bez wpłaty: {counts.unpaid}
          {' · '}lista rezerwowa: {counts.waitlist}
          {' · '}rezygnacje: {counts.cancelled}
        </p>
      )}
      {counts && counts.waitlist > 0 && counts.taken < places && (
        <p style={{ marginBottom: 8 }}>
          Jest wolne miejsce, ale ktoś czeka na liście rezerwowej, więc strona pokazuje „Brak
          miejsc”, a nowe osoby trafiają na koniec listy. Osobie z listy ustaw status „zgłoszony”
          albo „rezygnacja”. Gdy nikt nie będzie czekał, zapisy otworzą się same.
        </p>
      )}
      <p style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'center' }}>
        <a
          href={`${api}/trips/${id}/export`}
          className="btn btn--style-secondary btn--size-small"
          style={{ margin: 0 }}
        >
          Pobierz listę uczestników (Excel)
        </a>
        <Link href={list()}>Wszystkie zapisy</Link>
        <Link href={list('new')}>Bez wpłaty</Link>
        <Link href={list('waitlist')}>Lista rezerwowa</Link>
      </p>
    </div>
  )
}
