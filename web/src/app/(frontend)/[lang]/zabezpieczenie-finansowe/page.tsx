import { financialGuaranteePage } from '@/components/pages/LegalDocumentPage'
import { pageRoute } from '@/components/pages/pageRoute'

/** `/zabezpieczenie-finansowe` exists in Polish only — 404 under the other language (see `pageRoute`). */
const route = pageRoute(financialGuaranteePage, 'pl')

export const generateMetadata = route.generateMetadata
export default route.Page
