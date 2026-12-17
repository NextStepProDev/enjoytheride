import { contactPage } from '@/components/pages/ContactPage'
import { pageRoute } from '@/components/pages/pageRoute'

/** `/kontakt` exists in Polish only — 404 under the other language (see `pageRoute`). */
const route = pageRoute(contactPage, 'pl')

export const generateMetadata = route.generateMetadata
export default route.Page
