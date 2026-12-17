import { termsOfParticipationPage } from '@/components/pages/LegalDocumentPage'
import { pageRoute } from '@/components/pages/pageRoute'

/** `/ogolne-warunki-uczestnictwa` exists in Polish only — 404 under the other language (see `pageRoute`). */
const route = pageRoute(termsOfParticipationPage, 'pl')

export const generateMetadata = route.generateMetadata
export default route.Page
