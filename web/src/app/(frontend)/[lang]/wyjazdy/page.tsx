import { tripsPage } from '@/components/pages/TripsPage'
import { pageRoute } from '@/components/pages/pageRoute'

/** `/wyjazdy` exists in Polish only — 404 under the other language (see `pageRoute`). */
const route = pageRoute(tripsPage, 'pl')

export const generateMetadata = route.generateMetadata
export default route.Page
