import { whyUsPage } from '@/components/pages/WhyUsPage'
import { pageRoute } from '@/components/pages/pageRoute'

/** `/dlaczego-z-nami` exists in Polish only — 404 under the other language (see `pageRoute`). */
const route = pageRoute(whyUsPage, 'pl')

export const generateMetadata = route.generateMetadata
export default route.Page
