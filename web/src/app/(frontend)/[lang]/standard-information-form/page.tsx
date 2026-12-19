import { standardInformationFormPage } from '@/components/pages/LegalDocumentPage'
import { pageRoute } from '@/components/pages/pageRoute'

/** `/standard-information-form` exists in English only — 404 under the other language (see `pageRoute`). */
const route = pageRoute(standardInformationFormPage, 'en')

export const generateMetadata = route.generateMetadata
export default route.Page
