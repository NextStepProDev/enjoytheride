/**
 * Content that shows itself on scrolling (`components/ScrollReveal.tsx`) —
 * the pure decisions, tested under `node --test`.
 */

/** The attribute that marks an element to reveal; the CSS reads it. */
export const REVEAL_ATTRIBUTE = 'data-reveal'
/** On an element that was on screen when the script started (never hidden). */
export const REVEAL_INITIAL_ATTRIBUTE = 'data-reveal-initial'
/** Set once an element has been revealed — never taken away. */
export const REVEALED_ATTRIBUTE = 'data-revealed'
/** On `<html>` once the script runs: only then may anything be hidden. */
export const REVEAL_READY_CLASS = 'reveal-ready'

/** The step between elements that come into view together (a row of cards). */
export const REVEAL_STEP_MS = 80
/** After this many, the rest of a batch waits no longer — a long list never drags. */
export const REVEAL_MAX_STEPS = 4

/** How long the `index`-th element of one batch waits before it rises. */
export function revealDelay(index: number): number {
  return Math.min(Math.max(index, 0), REVEAL_MAX_STEPS) * REVEAL_STEP_MS
}

/**
 * Whether an element is in view already when the script starts — it is shown
 * as it is, never hidden first: what the first screen shows must not wait
 * for JavaScript (the visitor sees it, and Google times it).
 */
export function alreadyInView(top: number, bottom: number, viewportHeight: number): boolean {
  return top < viewportHeight && bottom > 0
}
