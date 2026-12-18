/**
 * `npm run sweep` — runs the nightly sweep now (`lib/dailySweep.ts`), e.g.
 * to check it on the server: `docker compose exec app …` has no Payload CLI
 * in the standalone image, so run it locally against a tunnel, or wait for
 * 04:00.
 */
import { getPayload } from 'payload'
import config from '@payload-config'

import { runDailySweep } from '../src/lib/dailySweep'

const payload = await getPayload({ config })
await runDailySweep(payload)
process.exit(0)
