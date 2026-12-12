/**
 * The JSX runtime of the whole application (tsconfig `jsxImportSource: "@/jsx"`).
 *
 * React's own runtime with one addition: string children — of HTML elements
 * and components alike — go through `fixOrphans()`, so no one-letter Polish
 * word is ever left at the end of a line, in texts written in code and in data
 * from the database alike, without anyone remembering it. The server and the
 * browser run the same code, so hydration sees identical text.
 *
 * Not covered: text a library builds itself, with its own compiled JSX (it
 * imports `react/jsx-runtime` directly). Our text passed to a library component
 * IS covered — it is fixed here, as that component's children. The library
 * that builds our content itself — Payload's rich text — goes through
 * `components/RichText.tsx`.
 */
import * as React from 'react/jsx-runtime'

import { withTypography } from './typographyProps'

export { Fragment } from 'react/jsx-runtime'
export type { JSX } from 'react/jsx-runtime'

export function jsx(type: Parameters<typeof React.jsx>[0], props: unknown, key?: string) {
  return React.jsx(type, withTypography(type, props), key)
}

export function jsxs(type: Parameters<typeof React.jsx>[0], props: unknown, key?: string) {
  return React.jsxs(type, withTypography(type, props), key)
}
