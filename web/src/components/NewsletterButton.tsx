'use client'

import { useFormStatus } from 'react-dom'

/** The one button on the newsletter pages — disabled while the action runs. */
export function NewsletterButton({ label, busyLabel }: { label: string; busyLabel: string }) {
  const { pending } = useFormStatus()
  return (
    <button type="submit" disabled={pending} className="btn">
      {pending ? busyLabel : label}
    </button>
  )
}
