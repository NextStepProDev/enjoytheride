import { termsOfServicePage } from '@/components/pages/LegalDocumentPage'
import { pageRoute } from '@/components/pages/pageRoute'

/** `/regulamin` exists in Polish only — 404 under the other language (see `pageRoute`). */
const route = pageRoute(termsOfServicePage, 'pl')

export const generateMetadata = route.generateMetadata
export default route.Page
