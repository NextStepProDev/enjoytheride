import { privacyPolicyPage } from '@/components/pages/LegalDocumentPage'
import { pageRoute } from '@/components/pages/pageRoute'

/** `/polityka-prywatnosci` exists in Polish only — 404 under the other language (see `pageRoute`). */
const route = pageRoute(privacyPolicyPage, 'pl')

// Dynamic, unlike the other documents: a legal text must show the moment Agata
// publishes it, not after the page's 5-minute cache.
export const dynamic = 'force-dynamic'

export const generateMetadata = route.generateMetadata
export default route.Page
