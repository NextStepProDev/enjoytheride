/**
 * Runs once when the Next.js server starts (Next's `instrumentation.ts`):
 * schedules the nightly sweep (`lib/dailySweep.ts` — retention of bookings)
 * and the broadcast queue (`lib/broadcastSender.ts`, every 20 s). Both start
 * only with the server: after a change here, restart `npm run dev`.
 *
 * Only in the Node.js runtime: the sweep talks to Postgres through Payload,
 * which the edge runtime cannot load — hence the dynamic imports behind the
 * check, the pattern Next documents for runtime-specific code.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return
  const [{ getPayload }, { default: config }, { scheduleDailySweep }, { scheduleBroadcastWorker }] =
    await Promise.all([
      import('payload'),
      import('@payload-config'),
      import('@/lib/dailySweep'),
      import('@/lib/broadcastSender'),
    ])
  scheduleDailySweep(() => getPayload({ config }))
  scheduleBroadcastWorker(() => getPayload({ config }))
}
