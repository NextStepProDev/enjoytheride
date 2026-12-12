import type { GlobalConfig } from 'payload'

import { SiteConfig } from './SiteConfig'

/** Every global — one list for `payload.config.ts` and `lib/access.test.ts`. */
export const globals: GlobalConfig[] = [SiteConfig]
