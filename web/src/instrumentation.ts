/**
 * Runs once when the Next.js server starts (Next's `instrumentation.ts`):
 * schedules the nightly sweep (`lib/dailySweep.ts` — retention of bookings).
 *
 * Only in the Node.js runtime: the sweep talks to Postgres through Payload,
 * which the edge runtime cannot load — hence the dynamic imports behind the
 * check, the pattern Next documents for runtime-specific code.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return
  const [{ getPayload }, { default: config }, { scheduleDailySweep }] = await Promise.all([
    import('payload'),
    import('@payload-config'),
    import('@/lib/dailySweep'),
  ])
  scheduleDailySweep(() => getPayload({ config }))
}
