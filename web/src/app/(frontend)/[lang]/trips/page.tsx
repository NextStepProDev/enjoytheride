import { tripsPage } from '@/components/pages/TripsPage'
import { pageRoute } from '@/components/pages/pageRoute'

/** `/trips` exists in English only — 404 under the other language (see `pageRoute`). */
const route = pageRoute(tripsPage, 'en')

export const generateMetadata = route.generateMetadata
export default route.Page
