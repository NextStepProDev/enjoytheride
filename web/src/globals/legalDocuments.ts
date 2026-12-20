import type { GlobalConfig } from 'payload'

import { anyone, isAdmin } from '../lib/access'

/**
 * The organiser's documents, linked from the footer — one global each, so the
 * panel shows exactly these five and nothing can be created beside them.
 *
 * Versions are kept, ALL of them (`max: 0`): a booking will record which terms
 * the participant accepted (stage 2, rule 16), and the text in force on that
 * day must still exist when a dispute comes a year later. `readVersions` is
 * the panel's only — the published text is public, its history is not.
 *
 * The privacy policy is one of them since 19.12.2026: Agata writes and
 * publishes it herself — the site carries no text of its own. What the code
 * does with personal data is in the technical note she was given; a change
 * that touches it is reported to her (CLAUDE.md, "Privacy policy").
 *
 * ⚠️ Slugs must not end in "s" (Payload strips it for the type name).
 */
function legalDocument(slug: string, label: string, description: string): GlobalConfig {
  return {
    slug,
    label,
    admin: { group: 'Dokumenty', description },
    versions: { max: 0 },
    access: { read: anyone, update: isAdmin, readVersions: isAdmin },
    fields: [
      {
        name: 'effectiveFrom',
        type: 'date',
        label: 'Obowiązuje od',
        admin: {
          date: { pickerAppearance: 'dayOnly', displayFormat: 'd.MM.yyyy' },
          description: 'Pokazuje się pod tytułem dokumentu. Zmień przy każdej zmianie treści.',
        },
      },
      {
        name: 'content',
        type: 'richText',
        label: 'Treść',
        localized: true,
        admin: {
          description:
            'Wpisz w obu językach (przełącznik u góry). Poprzednie wersje są zapisane w ' +
            'zakładce „Wersje”.',
        },
      },
    ],
  }
}

export const TermsOfParticipation = legalDocument(
  'terms-of-participation',
  'Ogólne Warunki Uczestnictwa',
  'Warunki, które uczestnik akceptuje przy zapisie.',
)

export const FinancialGuarantee = legalDocument(
  'financial-guarantee',
  'Zabezpieczenie finansowe',
  'Gwarancja ubezpieczeniowa i Turystyczny Fundusz Gwarancyjny.',
)

export const StandardInformationForm = legalDocument(
  'standard-information-form',
  'Standardowy Formularz Informacyjny',
  'Obowiązkowy dokument informacyjny dla imprez turystycznych. Przy zapisie uczestnik ' +
    'potwierdza, że się z nim zapoznał (art. 41 ustawy o imprezach turystycznych — ciężar ' +
    'dowodu spoczywa na organizatorze), więc każda wersja zostaje zapisana.',
)

export const PrivacyPolicy = legalDocument(
  'privacy-policy',
  'Polityka prywatności',
  'Pisze i publikuje właścicielka. Dopóki tekst nie jest wpisany w danym języku, ' +
    'strona pokazuje „w przygotowaniu” i nie trafia do wyszukiwarek. Każda wersja zostaje zapisana.',
)

export const TermsOfService = legalDocument(
  'terms-of-service',
  'Regulamin usług elektronicznych',
  'Regulamin świadczenia usług drogą elektroniczną (formularz, maile).',
)
