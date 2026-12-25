import { getPayload, type Payload } from 'payload'
import config from '@payload-config'

import { SITE_URL } from '@/lib/site'

/**
 * The integration tests' own small runner (`npm run test:integration`),
 * carried over from abcwspinania.
 *
 * Why not `node:test`: the tests run inside `payload run` (it loads `.env`,
 * resolves the `@/` aliases and gives a real Payload against a real
 * database). `payload run` calls `process.exit(0)` the moment the script's
 * import settles — `node:test` would be cut off mid-run and every failure
 * would end in exit code 0. Here every test is awaited in order and the exit
 * code is set explicitly.
 *
 * NO REAL EMAIL, twice over: the npm script empties `BREVO_API_KEY`, and
 * `payload.sendEmail` is replaced by an in-memory outbox.
 *
 * Every record is tagged and deleted at the end, so the tests can run
 * against a development database without leaving anything behind.
 */

export interface SentEmail {
  to: string
  subject: string
  text: string
  replyTo: string | null
  /** The sender's address when the message sets its own (the newsletter). */
  from: string | null
  headers: Record<string, string>
}

type Cleanup = () => Promise<unknown>

const tests: { name: string; fn: () => Promise<void> }[] = []
const cleanups: Cleanup[] = []

export const tag = `it${Date.now().toString(36)}`
export const BASE_URL = (process.env.TEST_BASE_URL || 'http://localhost:3000').replace(/\/$/, '')
export const outbox: SentEmail[] = []

export const payload: Payload = await getPayload({ config })
payload.sendEmail = (async (message: Record<string, unknown>) => {
  outbox.push({
    to: String(message.to),
    subject: String(message.subject),
    text: String(message.text ?? ''),
    replyTo: message.replyTo ? String(message.replyTo) : null,
    from:
      message.from && typeof message.from === 'object' && 'address' in message.from
        ? String((message.from as { address: unknown }).address)
        : message.from
          ? String(message.from)
          : null,
    headers: (message.headers ?? {}) as Record<string, string>,
  })
}) as Payload['sendEmail']

export function test(name: string, fn: () => Promise<void>) {
  tests.push({ name, fn })
}

/** Runs once, after ALL tests, newest first — register right after creating. */
export function cleanup(fn: Cleanup) {
  cleanups.push(fn)
}

/**
 * Deletes a global's versions saved since `since`, then checks none is left.
 * Call it BEFORE registering any restore: cleanups run in reverse, so this
 * runs after them — and a restore is itself a save that writes a version.
 */
export function dropVersionsSince(
  globalSlug: 'home-page' | 'about-page' | 'faq-page' | 'why-us-page',
  since: string,
) {
  cleanup(async () => {
    await payload.db.deleteVersions({
      globalSlug,
      where: { createdAt: { greater_than_equal: since } },
    })
    const left = await payload.countGlobalVersions({
      global: globalSlug,
      where: { createdAt: { greater_than_equal: since } },
      overrideAccess: true,
    })
    if (left.totalDocs) throw new Error(`${left.totalDocs} version(s) of ${globalSlug} left`)
  })
}

export function email(name: string): string {
  return `${tag}-${name}@example.invalid`
}

export async function http(path: string, init: RequestInit & { token?: string } = {}) {
  const { token, ...rest } = init
  const headers = new Headers(rest.headers)
  if (token) headers.set('Authorization', `JWT ${token}`)
  // A browser sends its own origin with a request that carries the panel's
  // cookie; the panel refuses such a cookie from any other origin (csrf in
  // payload.config.ts). The harness does the same, or its cookie requests
  // would be refused as cross-site.
  if (headers.has('cookie') && !headers.has('origin')) headers.set('origin', SITE_URL)
  // A FormData body sets its own multipart type (with the boundary).
  if (rest.body && !(rest.body instanceof FormData) && !headers.has('content-type')) {
    headers.set('content-type', 'application/json')
  }
  return fetch(`${BASE_URL}${path}`, { ...rest, headers, redirect: 'manual' })
}

// --- fixtures -------------------------------------------------------------------

let adminNumber = 0

export async function makeAdmin(): Promise<{ id: number; email: string; token: string }> {
  adminNumber += 1
  const address = email(`admin${adminNumber}`)
  const password = 'integration-test-password'
  const admin = await payload.create({
    collection: 'users',
    data: { email: address, password },
    overrideAccess: true,
  })
  cleanup(() => payload.delete({ collection: 'users', id: admin.id, overrideAccess: true }))
  const { token } = await payload.login({ collection: 'users', data: { email: address, password } })
  return { id: admin.id, email: address, token: token! }
}

let tripNumber = 0

export async function makeTrip(
  published = true,
  dates: { startDate?: string; endDate?: string; places?: number } = {},
) {
  tripNumber += 1
  const trip = await payload.create({
    collection: 'trips',
    data: {
      title: `Wyjazd testowy ${tag} ${tripNumber}`,
      slug: `${tag}-${tripNumber}`,
      startDate: dates.startDate ?? new Date(Date.now() + 30 * 86_400_000).toISOString(),
      endDate: dates.endDate ?? new Date(Date.now() + 37 * 86_400_000).toISOString(),
      price: 4990,
      places: dates.places ?? 12,
      bookingStatus: 'open',
      _status: published ? 'published' : 'draft',
    },
    overrideAccess: true,
  })
  cleanup(() => payload.delete({ collection: 'trips', id: trip.id, overrideAccess: true }))
  return trip
}

/** The one deposit of every trip, for a test that counts it; put back afterwards. */
export async function setDeposit(depositPercent: number): Promise<void> {
  const set = (percent: number) =>
    payload.updateGlobal({
      slug: 'site-config',
      data: { depositPercent: percent },
      overrideAccess: true,
    })
  const before = (await payload.findGlobal({ slug: 'site-config', depth: 0 })).depositPercent
  cleanup(() => set(before))
  await set(depositPercent)
}

// --- running ------------------------------------------------------------------

export async function run(): Promise<never> {
  let failed = 0
  const serverUp = await fetch(`${BASE_URL}/api/users/me`).then(
    () => true,
    () => false,
  )
  if (!serverUp) {
    console.error(
      `✖ No server at ${BASE_URL} — start it (npm run dev) or set TEST_BASE_URL. The HTTP tests need it.`,
    )
    await payload.destroy()
    process.exit(1)
  }
  for (const { name, fn } of tests) {
    const started = Date.now()
    try {
      await fn()
      console.log(`✔ ${name} (${Date.now() - started} ms)`)
    } catch (error) {
      failed += 1
      console.error(
        `✖ ${name}\n  ${error instanceof Error ? (error.stack ?? error.message) : String(error)}`,
      )
    }
  }
  // A failed cleanup fails the run too: leftovers in a development database
  // are how the next run starts from a state nobody chose.
  let leftovers = 0
  for (const fn of cleanups.reverse()) {
    await fn().catch((error) => {
      leftovers += 1
      console.error(`✖ cleanup failed: ${error}`)
    })
  }
  console.log(`\n${tests.length - failed} passed, ${failed} failed, ${leftovers} cleanup errors`)
  await payload.destroy()
  process.exit(failed || leftovers ? 1 : 0)
}
