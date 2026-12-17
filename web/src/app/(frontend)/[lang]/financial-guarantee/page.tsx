import { financialGuaranteePage } from '@/components/pages/LegalDocumentPage'
import { pageRoute } from '@/components/pages/pageRoute'

/** `/financial-guarantee` exists in English only — 404 under the other language (see `pageRoute`). */
const route = pageRoute(financialGuaranteePage, 'en')

export const generateMetadata = route.generateMetadata
export default route.Page
