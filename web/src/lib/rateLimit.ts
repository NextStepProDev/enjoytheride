/**
 * A token bucket per key — the arithmetic of `lib/actionLimit.ts`, with no
 * Next or Payload import so `node --test` can run it (from abcwspinania).
 *
 * Each key starts with `capacity` tokens and gets `perMinute` back every
 * minute, never above `capacity`. A request spends one; with none left it is
 * refused. The same shape as nginx's `limit_req … burst=… nodelay`.
 */

export interface Bucket {
  tokens: number
  /** When `tokens` was last brought up to date, in ms. */
  at: number
}

export interface BucketLimit {
  capacity: number
  perMinute: number
}

/** Above this many keys, buckets that have refilled completely are dropped. */
const PRUNE_ABOVE = 5000

/**
 * Tokens earned since `at`. Never negative: a clock stepped back (NTP) would
 * otherwise read as minus hundreds of tokens and lock an address out for as
 * long as the clock went back.
 */
function refill(limit: BucketLimit, at: number, now: number): number {
  return (Math.max(0, now - at) / 60_000) * limit.perMinute
}

/** Spends one token of `key`'s bucket; false when there is none left. */
export function takeToken(
  buckets: Map<string, Bucket>,
  key: string,
  limit: BucketLimit,
  now: number,
): boolean {
  if (buckets.size > PRUNE_ABOVE) prune(buckets, limit, now)
  const bucket = buckets.get(key)
  const tokens = bucket
    ? Math.min(limit.capacity, bucket.tokens + refill(limit, bucket.at, now))
    : limit.capacity
  if (tokens < 1) {
    buckets.set(key, { tokens, at: now })
    return false
  }
  buckets.set(key, { tokens: tokens - 1, at: now })
  return true
}

/** A full bucket says nothing a missing one would not — memory stays bounded. */
function prune(buckets: Map<string, Bucket>, limit: BucketLimit, now: number) {
  for (const [key, bucket] of buckets) {
    if (bucket.tokens + refill(limit, bucket.at, now) >= limit.capacity) {
      buckets.delete(key)
    }
  }
}

/**
 * The key a budget counts by, for a visitor's address. An IPv6 visitor
 * usually owns a whole /64 — one home or one phone can hand out endlessly
 * many addresses inside it — so the first four groups of an IPv6 address
 * stand for all of it (audit, 22.12.2026). An IPv4 address is its own key.
 */
export function limitKey(ip: string): string {
  if (!ip.includes(':')) return ip
  // An IPv4-mapped address (::ffff:1.2.3.4) is still one IPv4 visitor.
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip)
  if (mapped) return mapped[1]
  const groups = expandIPv6(ip)
  return groups ? `${groups.slice(0, 4).join(':')}::/64` : ip
}

/** The eight 16-bit groups of an IPv6 address, or null when it does not parse. */
function expandIPv6(ip: string): string[] | null {
  const [head, tail, ...rest] = ip.split('::')
  if (rest.length > 0) return null
  const left = head ? head.split(':') : []
  const right = tail ? tail.split(':') : []
  const missing = 8 - left.length - right.length
  if (tail === undefined ? left.length !== 8 : missing < 1) return null
  const groups = [...left, ...Array(tail === undefined ? 0 : missing).fill('0'), ...right]
  if (groups.length !== 8 || !groups.every((g) => /^[0-9a-f]{1,4}$/i.test(g))) return null
  return groups.map((g) => g.toLowerCase().padStart(4, '0'))
}
