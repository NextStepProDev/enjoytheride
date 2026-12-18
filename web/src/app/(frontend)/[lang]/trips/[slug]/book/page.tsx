import { bookingRoute } from '@/components/pages/BookingPage'

/**
 * A trip's booking form in English (see `bookingRoute`). Dynamic: it counts the
 * places and its 404 is the trip's own `not-found.tsx`, which reads a header.
 */
export const dynamic = 'force-dynamic'

const route = bookingRoute('en')

export const generateMetadata = route.generateMetadata
export default route.Page
