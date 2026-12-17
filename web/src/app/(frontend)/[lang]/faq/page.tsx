import { faqPage } from '@/components/pages/FaqPage'
import { pageRoute } from '@/components/pages/pageRoute'

/** `/faq` — the one page name both languages share. */
const route = pageRoute(faqPage)

export const generateMetadata = route.generateMetadata
export default route.Page
