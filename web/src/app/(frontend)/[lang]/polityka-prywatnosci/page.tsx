import { privacyPolicyPage } from '@/components/pages/PrivacyPolicyPage'
import { pageRoute } from '@/components/pages/pageRoute'

/** `/polityka-prywatnosci` — Polish only; `/en/privacy-policy` is the English one. */
const route = pageRoute(privacyPolicyPage, 'pl')

// Dynamic: it names the controller from the panel, and a copy baked before
// Agata filled in her details would keep saying "being prepared" (ISR, 5 min).
export const dynamic = 'force-dynamic'

export const generateMetadata = route.generateMetadata
export default route.Page
