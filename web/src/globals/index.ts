import type { GlobalConfig } from 'payload'

import { AboutPage } from './AboutPage'
import { ContactPage } from './ContactPage'
import { FaqPage } from './FaqPage'
import { FinancialGuarantee, TermsOfParticipation, TermsOfService } from './legalDocuments'
import { SiteConfig } from './SiteConfig'
import { WhyUsPage } from './WhyUsPage'

/**
 * Every global — one list for `payload.config.ts` and `lib/access.test.ts`,
 * in the order the panel lists them within a group.
 */
export const globals: GlobalConfig[] = [
  WhyUsPage,
  FaqPage,
  AboutPage,
  ContactPage,
  TermsOfParticipation,
  FinancialGuarantee,
  TermsOfService,
  SiteConfig,
]
