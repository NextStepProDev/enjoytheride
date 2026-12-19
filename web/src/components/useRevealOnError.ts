'use client'

import { useEffect, useRef } from 'react'

/**
 * After a refused send, takes the visitor to what is wrong: the first invalid
 * field (centred, focused — its message is right under it), or the summary
 * when no field is to blame (too fast, too many attempts, a failed save).
 *
 * Found 19.12.2026 on the live contact form: a too-short message gave only a
 * small navy line under the field, nothing moved, and it read as "nothing
 * happened". The booking form is long enough that the first error can sit
 * several screens above the button that was clicked.
 *
 * `state` changes with every answer, so a second refusal in a row brings the
 * visitor back too. The summary needs `tabIndex={-1}` (focusable, not a stop
 * for Tab); fields are marked by `aria-invalid="true"`, which both forms set.
 */
export function useRevealOnError(failed: boolean, state: unknown) {
  const summary = useRef<HTMLParagraphElement>(null)
  useEffect(() => {
    const box = summary.current
    if (!failed || !box) return
    const field = box.closest('form')?.querySelector<HTMLElement>('[aria-invalid="true"]')
    // Instant, not smooth: nobody should wait for a form that has just failed.
    if (field) {
      field.scrollIntoView({ block: 'center' })
      field.focus({ preventScroll: true })
    } else {
      box.scrollIntoView({ block: 'center' })
      box.focus({ preventScroll: true })
    }
  }, [failed, state])
  return summary
}
