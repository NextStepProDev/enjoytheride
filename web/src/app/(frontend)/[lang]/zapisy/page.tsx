import { chooseTripPage } from '@/components/pages/ChooseTripPage'
import { pageRoute } from '@/components/pages/pageRoute'

/**
 * `/zapisy` exists in Polish only — 404 under the other language (see
 * `pageRoute`). Dynamic: the places are counted now, as on the forms it leads to.
 */
export const dynamic = 'force-dynamic'

const route = pageRoute(chooseTripPage, 'pl')

export const generateMetadata = route.generateMetadata
export default route.Page
