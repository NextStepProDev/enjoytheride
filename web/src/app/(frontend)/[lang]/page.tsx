import { homePage } from '@/components/pages/HomePage'
import { pageRoute } from '@/components/pages/pageRoute'

// Both languages: `/` and `/en`. Canonical and hreflang come from the page's
// own metadata (`homePage.metadata`), never the layout: a layout's
// `alternates` is inherited by every page, and each would call the home page
// its canonical address.
const route = pageRoute(homePage)
export const generateMetadata = route.generateMetadata
export default route.Page
