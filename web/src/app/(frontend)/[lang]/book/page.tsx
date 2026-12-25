import { chooseTripPage } from '@/components/pages/ChooseTripPage'
import { pageRoute } from '@/components/pages/pageRoute'

/**
 * `/en/book` exists in English only — 404 under the other language (see
 * `pageRoute`). Dynamic: the places are counted now, as on the forms it leads to.
 */
export const dynamic = 'force-dynamic'

const route = pageRoute(chooseTripPage, 'en')

export const generateMetadata = route.generateMetadata
export default route.Page
