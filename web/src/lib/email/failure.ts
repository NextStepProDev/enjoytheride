/**
 * A failed send in words Agata reads in the panel — not Brevo's JSON. From
 * abcwspinania (`lib/broadcasts.ts`, `classifySendError`). The raw error goes
 * to the server log.
 *
 * Reads the message our adapter throws (`Brevo refused the email: <status>
 * <body>`, `lib/email/brevo.ts`). Pure — tested under `node --test`.
 */
export type SendFailure = 'limit' | 'recipient' | 'connection'

export function classifySendError(error: unknown): SendFailure {
  const message = error instanceof Error ? error.message : String(error)
  const match = /Brevo refused the email: (\d{3})\b/.exec(message)
  if (!match) return 'connection' // timeout, DNS, connection reset
  const status = Number(match[1])
  // 402 / 429 or a quota message: the daily limit (300 on the free plan).
  // 401 / 403: the key or the account — Brevo takes nothing until fixed.
  if (status === 401 || status === 402 || status === 403 || status === 429) return 'limit'
  if (/credit|quota|limit/i.test(message)) return 'limit'
  if (status >= 500) return 'connection'
  return 'recipient'
}

export function emailFailureReason(error: unknown): string {
  switch (classifySendError(error)) {
    case 'limit':
      return 'Brevo nie przyjmuje teraz maili (zwykle wyczerpany dzienny limit) — wyślij ponownie jutro'
    case 'recipient':
      return 'Brevo odrzucił ten adres — sprawdź, czy nie ma literówki'
    default:
      return 'brak połączenia z Brevo — spróbuj wysłać ponownie'
  }
}
