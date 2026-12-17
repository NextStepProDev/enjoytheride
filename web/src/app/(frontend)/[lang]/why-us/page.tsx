import { whyUsPage } from '@/components/pages/WhyUsPage'
import { pageRoute } from '@/components/pages/pageRoute'

/** `/why-us` exists in English only — 404 under the other language (see `pageRoute`). */
const route = pageRoute(whyUsPage, 'en')

export const generateMetadata = route.generateMetadata
export default route.Page
