import { tripRoute } from '@/components/pages/TripPage'

/**
 * A trip's page in English (see `tripRoute`). Rendered on every request:
 * its `not-found.tsx` reads a header, which an ISR page turns into a 500.
 * A route segment option must be a literal in this file — hence not in `tripRoute`.
 */
export const dynamic = 'force-dynamic'

const route = tripRoute('en')

export const generateMetadata = route.generateMetadata
export default route.Page
