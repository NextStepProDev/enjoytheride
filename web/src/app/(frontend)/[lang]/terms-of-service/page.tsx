import { termsOfServicePage } from '@/components/pages/LegalDocumentPage'
import { pageRoute } from '@/components/pages/pageRoute'

/** `/terms-of-service` exists in English only — 404 under the other language (see `pageRoute`). */
const route = pageRoute(termsOfServicePage, 'en')

export const generateMetadata = route.generateMetadata
export default route.Page
