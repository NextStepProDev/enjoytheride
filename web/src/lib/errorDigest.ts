/**
 * The `digest` Next attaches to a server error — the number that matches the
 * line in the server's log. Anything else thrown (a Client Component may throw
 * any value) has none.
 *
 * Out of `error.tsx` on purpose: Next's examples name that component `Error`,
 * and inside it `instanceof Error` then tests against the component itself —
 * always false, so the number never showed (caught in review, 13.12.2026).
 * Pure, so `node --test` covers it.
 */
export function errorDigest(error: unknown): string | undefined {
  if (!(error instanceof globalThis.Error)) return undefined
  const { digest } = error as { digest?: unknown }
  return typeof digest === 'string' ? digest : undefined
}
