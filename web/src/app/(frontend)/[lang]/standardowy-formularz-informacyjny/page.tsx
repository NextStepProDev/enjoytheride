import { standardInformationFormPage } from '@/components/pages/LegalDocumentPage'
import { pageRoute } from '@/components/pages/pageRoute'

/** `/standardowy-formularz-informacyjny` exists in Polish only — 404 under the other language (see `pageRoute`). */
const route = pageRoute(standardInformationFormPage, 'pl')

export const generateMetadata = route.generateMetadata
export default route.Page
