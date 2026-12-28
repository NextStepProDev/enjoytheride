import { titleFontResponse } from '@/lib/titleFont'

/** Read on every request: at build time there is no file (`lib/titleFont.ts`). */
export const dynamic = 'force-dynamic'

export const GET = () => titleFontResponse()
