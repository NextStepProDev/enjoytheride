/**
 * Removes from the standalone output the pages `next build` rendered WITHOUT
 * a database, so the image never serves them (run by the Dockerfile, after
 * the build).
 *
 * Why: the image is built with no database (`withPayloadSafe()` renders
 * empty), and every page with `revalidate` still gets baked at build time —
 * `/obozy` without camps, `/o-nas` with the photo placeholder, the footer
 * without the phone. Next serves such a copy to the FIRST visitor after a
 * deploy (stale-while-revalidate: old copy now, fresh one in the background)
 * and only the second one sees the content. Every deploy starts a new
 * container, so it happened after every deploy, on every such page. Seen on
 * production 09.12.2026: `/obozy` with no camps and `/o-nas` with the grey
 * "Zdjęcie · instruktor przy skale" box until a refresh.
 *
 * With the copy gone, Next renders the page from the database on the first
 * request (`x-nextjs-cache: MISS`) and caches it as before — measured on
 * Next 16.5.0. Routes with `initialRevalidateSeconds: false` (icons, `og`,
 * robots, manifest) do not read the database and stay. So would a page with
 * `revalidate` and `dynamicParams = false` (none today): without its files
 * Next answers 404.
 *
 * Fails the build when the files are not where expected — a Next upgrade that
 * moves them must not make this script silently do nothing.
 *
 * Usage: node scripts/drop-build-time-pages.mjs <path to .next/standalone>
 */
import { existsSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'

const standalone = process.argv[2]
if (!standalone) {
  console.error('Usage: node scripts/drop-build-time-pages.mjs <.next/standalone>')
  process.exit(1)
}

const manifest = JSON.parse(
  readFileSync(join(standalone, '.next', 'prerender-manifest.json'), 'utf8'),
)
const appDir = join(standalone, '.next', 'server', 'app')

const dropped = []
const kept = []
for (const [route, { initialRevalidateSeconds, srcRoute }] of Object.entries(manifest.routes)) {
  if (typeof initialRevalidateSeconds !== 'number') continue
  // `dynamicParams = false` (`fallback: false`): Next answers 404 for any
  // parameter without a prerendered file, so removing it would break the page
  // instead of refreshing it. None today; the site would rather show a stale
  // copy than a 404.
  if (manifest.dynamicRoutes?.[srcRoute]?.fallback === false) {
    kept.push(route)
    continue
  }

  const base = join(appDir, route === '/' ? 'index' : route.slice(1))
  const body = ['.html', '.body'].find((ext) => existsSync(base + ext))
  if (!body) {
    console.error(`No prerendered file for ${route} (${base}.html / .body) — has Next moved them?`)
    process.exit(1)
  }
  for (const ext of ['.html', '.body', '.rsc', '.meta', '.segments', '.prefetch.rsc']) {
    rmSync(base + ext, { recursive: true, force: true })
  }
  dropped.push(route)
}

if (dropped.length === 0) {
  console.error('No page with `revalidate` in prerender-manifest.json — has the layout lost it?')
  process.exit(1)
}
console.log(`Dropped build-time copies of ${dropped.length} pages: ${dropped.join(' ')}`)
if (kept.length > 0) {
  console.log(`Kept (dynamicParams = false, would 404 without them): ${kept.join(' ')}`)
}
