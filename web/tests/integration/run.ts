/**
 * `npm run test:integration` — every suite against a real database and a
 * running server (`TEST_BASE_URL`, default http://localhost:3000).
 */
import './about.int'
import './access.int'
import './bookings.int'
import './broadcasts.int'
import './contract.int'
import './faq.int'
import './companyDetails.int'
import './contact.int'
import './exif.int'
import './gallery.int'
import './header.int'
import './home.int'
import './newsletter.int'
import './pageDrafts.int'
import './pages.int'
import './panelAccount.int'
import './preview.int'
import './privacy.int'
import './retention.int'
import './routing.int'
import './serviceEmails.int'
import './trips.int'
import './whyUs.int'
import './waitlist.int'
import { run } from './harness'

await run()
