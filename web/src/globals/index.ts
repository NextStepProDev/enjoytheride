import type { GlobalConfig } from 'payload'

import { AboutPage } from './AboutPage'
import { ContactPage } from './ContactPage'
import { ContractConfig } from './ContractConfig'
import { DifficultyScale } from './DifficultyScale'
import { FaqPage } from './FaqPage'
import { HomePage } from './HomePage'
import {
  FinancialGuarantee,
  PrivacyPolicy,
  StandardInformationForm,
  TermsOfParticipation,
  TermsOfService,
} from './legalDocuments'
import { PartnerList } from './PartnerList'
import { SiteConfig } from './SiteConfig'
import { WhyUsPage } from './WhyUsPage'

/**
 * Every global — one list for `payload.config.ts` and `lib/access.test.ts`,
 * in the order the panel lists them within a group.
 */
export const globals: GlobalConfig[] = [
  HomePage,
  WhyUsPage,
  FaqPage,
  AboutPage,
  ContactPage,
  PartnerList,
  TermsOfParticipation,
  FinancialGuarantee,
  StandardInformationForm,
  PrivacyPolicy,
  TermsOfService,
  SiteConfig,
  DifficultyScale,
  ContractConfig,
]
