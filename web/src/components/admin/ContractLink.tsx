'use client'

import { useConfig, useDocumentInfo } from '@payloadcms/ui'

/**
 * "Umowa (PDF)" in a booking's sidebar — opens the contract built from the
 * SAVED booking (`GET /api/bookings/:id/contract`) in a new tab, where it can
 * be printed or downloaded. A plain link: the panel's session cookie goes
 * along, and an error (no company details, data already removed) shows as
 * text in that tab.
 */
export function ContractLink() {
  const { id } = useDocumentInfo()
  const {
    config: {
      routes: { api },
    },
  } = useConfig()
  if (!id) return null
  return (
    <div style={{ marginBottom: 'var(--base)' }}>
      <a
        className="btn btn--style-secondary btn--size-small"
        style={{ margin: 0 }}
        href={`${api}/bookings/${id}/contract`}
        target="_blank"
        rel="noopener"
      >
        Umowa (PDF)
      </a>
      <p style={{ fontSize: 13, color: 'var(--theme-elevation-500)', margin: '6px 0 0' }}>
        Wzór roboczy — z danych zapisu i „Ustawień serwisu”. Treść umowy czeka na wzór. Zapisz
        zmiany przed otwarciem.
      </p>
    </div>
  )
}
