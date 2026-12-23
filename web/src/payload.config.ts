import path from 'path'
import { fileURLToPath } from 'url'

import { postgresAdapter } from '@payloadcms/db-postgres'
import { HeadingFeature, lexicalEditor } from '@payloadcms/richtext-lexical'
import { en } from '@payloadcms/translations/languages/en'
import { pl } from '@payloadcms/translations/languages/pl'
import { buildConfig } from 'payload'
import sharp from 'sharp'

import { collections } from './collections'
import { Users } from './collections/Users'
import { globals } from './globals'
import { DEFAULT_LOCALE, LOCALE_LABEL, LOCALES } from './i18n/config'
import { brevoAdapter } from './lib/email/brevo'
import { publicUrl, SERVICE_EMAILS_UNSUBSCRIBE_PATH } from './lib/email/links'
import { restorePublicMessage } from './lib/errorResponse'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

/**
 * The secret signs panel session tokens. Payload accepts an empty string
 * WITHOUT COMPLAINT, so a typo in the variable name would give a working app
 * issuing worthless tokens. We would rather the process refused to start.
 * Stages that issue no sessions (image build, type generation in CI) set an
 * explicit placeholder at the call site.
 */
function requireSecret(): string {
  const secret = process.env.PAYLOAD_SECRET
  if (secret) return secret
  throw new Error(
    'Brak PAYLOAD_SECRET. Wygeneruj: openssl rand -hex 32 — i ustaw w .env (lokalnie) ' +
      'albo w deploy/.env (produkcja).',
  )
}

/**
 * Email through Brevo — or, with no key, to the console (locally and in CI:
 * nobody gets mailed from a laptop by accident; on a server it is the loud
 * signal that the key is missing).
 */
function emailAdapter() {
  const apiKey = process.env.BREVO_API_KEY
  const email = process.env.EMAIL_FROM
  if (!apiKey || !email) return undefined
  return brevoAdapter({
    apiKey,
    sender: { email, name: process.env.EMAIL_FROM_NAME || 'Enjoy the Ride' },
    // Our own unsubscribe header on every email, in place of Brevo's, whose
    // one click would blocklist the address (CLAUDE.md, "Emails").
    serviceUnsubscribeUrl: `${publicUrl()}${SERVICE_EMAILS_UNSUBSCRIBE_PATH}`,
  })
}

export default buildConfig({
  admin: {
    user: Users.slug,
    // Payload's default "MMMM do yyyy, h:mm a" reads badly in Polish.
    dateFormat: 'd.MM.yyyy, HH:mm',
    importMap: {
      baseDir: path.resolve(dirname),
    },
    // "Pulpit" in the menu: Payload's only way back to the dashboard is a
    // small logo.
    components: {
      beforeNavLinks: ['/components/admin/DashboardNavLink#DashboardNavLink'],
      // Agata's logo instead of Payload's (login screen, the mark on each page).
      graphics: {
        Logo: '/components/admin/BrandGraphics#BrandLogo',
        Icon: '/components/admin/BrandGraphics#BrandIcon',
      },
    },
    meta: {
      titleSuffix: '— Enjoy the Ride',
      description: 'Panel zarządzania stroną Enjoy the Ride',
      // The site's favicon (the logo's "E"), not Payload's.
      icons: [{ rel: 'icon', type: 'image/png', url: '/icon.png' }],
    },
  },
  // The PANEL's own language (buttons, menus): Polish by default, English
  // selectable in the account settings.
  i18n: {
    supportedLanguages: { pl, en },
    fallbackLanguage: 'pl',
  },
  // The CONTENT's languages — every field with `localized: true` is stored
  // once per language, switched at the top of the edit form.
  //
  // `fallback: false` is a decision: the whole site must exist in both
  // languages, and with a fallback a missing English text would silently show
  // the Polish one — nobody would notice it was never translated. Without it a
  // gap shows as a gap. `lib/content.ts` passes `fallbackLocale: false` too.
  localization: {
    locales: LOCALES.map((code) => ({ code, label: LOCALE_LABEL[code] })),
    defaultLocale: DEFAULT_LOCALE,
    fallback: false,
  },
  collections,
  globals,
  hooks: {
    // A refusal from a hook reached the abcwspinania panel as "An unknown
    // error occurred." — the production minifier can leave Payload's error
    // class nameless. See the function.
    afterError: [({ error, result }) => restorePublicMessage(error, result)],
  },
  // Headings in rich text start at H2: every page has exactly one <h1> of its
  // own (rule 10), and an H1 typed into a text would be a second one. No
  // alignment tool: it offers "justify", and the site never justifies text
  // (rule 26).
  editor: lexicalEditor({
    features: ({ defaultFeatures }) => [
      ...defaultFeatures.filter((feature) => !['heading', 'align'].includes(feature.key)),
      HeadingFeature({ enabledHeadingSizes: ['h2', 'h3', 'h4'] }),
    ],
  }),
  // A panel session cookie is accepted only from this site's own origin
  // (Payload's default list is empty: any origin was accepted, and only
  // SameSite=Lax stood between a foreign page and a logged-in panel). The
  // panel's own requests send this origin; Bearer tokens are not affected.
  // Production only: `npm run dev` is also opened on port 3001 or from a phone.
  csrf: process.env.NODE_ENV === 'production' ? [publicUrl()] : [],
  email: emailAdapter(),
  secret: requireSecret(),
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  // GraphQL DISABLED: nothing uses it, and enabled it publishes the whole
  // schema at /api/graphql-playground.
  graphQL: {
    disable: true,
  },
  db: postgresAdapter({
    pool: {
      connectionString: process.env.DATABASE_URI || '',
    },
    // `push` locally only. In production the schema changes ONLY through
    // migrations, so a container start cannot rewrite a table with client data.
    push: process.env.NODE_ENV !== 'production',
    migrationDir: path.resolve(dirname, 'migrations'),
  }),
  sharp,
  upload: {
    limits: {
      // Must match `client_max_body_size` in deploy/nginx.conf (25 MB).
      fileSize: 25 * 1024 * 1024,
    },
  },
  plugins: [],
})
