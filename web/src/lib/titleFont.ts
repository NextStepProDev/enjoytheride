import { readFile } from 'node:fs/promises'
import path from 'node:path'

/**
 * The face of the subpages' titles: Twigs, the logo's own (bought by Agata,
 * 28.12.2026). ⚠️ Its licence forbids sharing the file, and this repository and its
 * image are public: the file is in NEITHER. It lies beside the uploaded photos,
 * `UPLOAD_DIR/fonts/twigs.woff2`, so the nightly copy of the uploads holds it too.
 * Without it (CI, a fresh clone) the titles are in the headings' usual face.
 */
export async function titleFontResponse(
  uploads = process.env.UPLOAD_DIR ?? path.resolve(process.cwd(), 'uploads'),
): Promise<Response> {
  const file = await readFile(path.join(uploads, 'fonts', 'twigs.woff2')).catch(() => null)
  if (!file) {
    return new Response(null, { status: 404, headers: { 'Cache-Control': 'no-store' } })
  }
  return new Response(new Uint8Array(file), {
    headers: {
      'Content-Type': 'font/woff2',
      // A week, like the files in `public/`: another font needs another address.
      'Cache-Control': 'public, max-age=604800, stale-while-revalidate=86400',
      // Licensed for this site only: no other page may load it from here.
      'Cross-Origin-Resource-Policy': 'same-origin',
    },
  })
}
