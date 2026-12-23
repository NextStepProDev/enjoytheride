/**
 * The hand-drawn underline of a heading (`components/HandLine.tsx`,
 * 19.12.2026), drawn like the logo's letters: ONE thin pen line that goes
 * across and back two or three times almost exactly over itself, never
 * lifted.
 *
 * Every heading gets its own: the line comes from a generator seeded with
 * the heading's text — the same text always draws the same line, two texts
 * never the same one. Pure — tested under `node --test`.
 *
 * Drawn in real pixels for the measured width, so the passes stay a pixel
 * or two apart at any heading's width (a stretched box would scale them).
 */

/** FNV-1a: a text → a 32-bit seed. */
export function seedOf(text: string): number {
  let hash = 0x811c9dc5
  for (const char of text) {
    hash ^= char.codePointAt(0)!
    hash = Math.imul(hash, 0x01000193)
  }
  return hash >>> 0
}

/** mulberry32: a small deterministic generator, numbers in [0, 1). */
export function generator(seed: number): () => number {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const round = (value: number) => Math.round(value * 10) / 10
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))

/**
 * The path (`d`) of one underline `width` × `height` px, as the logo draws a
 * stroke: the pen goes across and back two or three times almost exactly
 * over itself — the passes a pixel or two apart, each with its own slow wave
 * so they cross — turning in a tight reversal, never lifted. One smooth
 * curve (Catmull-Rom through the points, as cubic Béziers): the logo's lines
 * are smooth, not jagged.
 */
export function handLine(text: string, width: number, height: number): string {
  const random = generator(seedOf(text))
  const between = (low: number, high: number) => low + random() * (high - low)
  const middle = height / 2
  const spread = Math.min(2.2, height * 0.3) // how far a pass strays from the middle
  const passes = 2 + Math.floor(random() * 2)
  const tilt = between(-0.6, 0.6) // the whole line, drawn in one go
  const reach = Math.min(4, width * 0.02) // how far the pen overshoots a turn
  const points: [number, number][] = []
  for (let pass = 0; pass < passes; pass += 1) {
    const rightward = pass % 2 === 0
    // The first pass spans the width; the later ones turn a little short.
    const near = pass === 0 ? 0 : reach + between(0, width * 0.05)
    const far = width - (pass === 0 ? 0 : reach + between(0, width * 0.05))
    const from = rightward ? near : far
    const to = rightward ? far : near
    // Each pass on the other side of the middle: drawn over each other at
    // random they could coincide and read as one plain line.
    const offset = (pass % 2 === 0 ? -1 : 1) * between(0.25, 0.45) * spread
    const phase = between(0, Math.PI * 2)
    const waves = between(0.6, 1.6)
    const count = clamp(Math.round(width / 90), 3, 10)
    for (let i = pass === 0 ? 0 : 1; i <= count; i += 1) {
      const along = i / count
      const x = from + along * (to - from)
      const wave = Math.sin(phase + (x / width) * Math.PI * 2 * waves) * spread * 0.5
      const y = middle + offset + wave + tilt * (x / width - 0.5)
      points.push([x, clamp(y, 0.75, height - 0.75)])
    }
    if (pass < passes - 1) {
      // The reversal: a point just past the end, the pen's overshoot.
      const [x, y] = points[points.length - 1]!
      points.push([clamp(x + (rightward ? reach : -reach), 0, width), y + between(-0.3, 0.3)])
    }
  }
  // Catmull-Rom → cubic Bézier: a smooth curve through every point.
  const parts = [`M${round(points[0]![0])} ${round(points[0]![1])}`]
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[Math.max(0, i - 1)]!
    const p1 = points[i]!
    const p2 = points[i + 1]!
    const p3 = points[Math.min(points.length - 1, i + 2)]!
    const c1x = clamp(p1[0] + (p2[0] - p0[0]) / 6, 0, width)
    const c1y = clamp(p1[1] + (p2[1] - p0[1]) / 6, 0, height)
    const c2x = clamp(p2[0] - (p3[0] - p1[0]) / 6, 0, width)
    const c2y = clamp(p2[1] - (p3[1] - p1[1]) / 6, 0, height)
    parts.push(
      `C${round(c1x)} ${round(c1y)} ${round(c2x)} ${round(c2y)} ${round(p2[0])} ${round(p2[1])}`,
    )
  }
  return parts.join(' ')
}
