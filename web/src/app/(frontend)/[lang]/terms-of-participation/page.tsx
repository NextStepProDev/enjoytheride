import { termsOfParticipationPage } from '@/components/pages/LegalDocumentPage'
import { pageRoute } from '@/components/pages/pageRoute'

/** `/terms-of-participation` exists in English only — 404 under the other language (see `pageRoute`). */
const route = pageRoute(termsOfParticipationPage, 'en')

export const generateMetadata = route.generateMetadata
export default route.Page
