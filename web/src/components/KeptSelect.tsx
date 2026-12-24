import type { ComponentProps } from 'react'

/**
 * A list that keeps its choice when the server refuses the form.
 *
 * After a server action React resets the form to its defaults. A text field's
 * default follows `defaultValue`, a `<select>`'s does NOT: it stays what it was
 * on the first render (React 19). So a refused booking put "+420" back to "+48"
 * without a word, and a chosen size back to "choose" (found 24.12.2026). The
 * `key` makes a new list when the kept value changes, with the right default.
 *
 * `kept` — the value the server sent back, or the initial one.
 */
export function KeptSelect({
  kept,
  ...props
}: { kept: string } & Omit<ComponentProps<'select'>, 'value' | 'defaultValue'>) {
  return <select key={kept} defaultValue={kept} {...props} />
}
