import { contactPage } from '@/components/pages/ContactPage'
import { pageRoute } from '@/components/pages/pageRoute'

/** `/contact` exists in English only — 404 under the other language (see `pageRoute`). */
const route = pageRoute(contactPage, 'en')

export const generateMetadata = route.generateMetadata
export default route.Page
