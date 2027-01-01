# enjoytheride — project rules

Website and booking system for **Enjoy the Ride** — cycling camps and trips
across Europe. The owner who runs the site day to day is **Agata** (content,
bookings, deposits); Mateusz builds and maintains it.

This project **starts from the infrastructure of `abcwspinania`** (12.12.2026),
the same stack, CI/CD and deploy, cut down to what is needed here. Every rule
marked *(ABC)* below cost time there; its reason is written next to it. Before
changing one, check whether the reason still applies. The full story of each
lives in `abcwspinania/CLAUDE.md` and `abcwspinania/.claude/rules/` — **read
it there when touching the same area** (emails, contracts, bookings, deploy).

Private notes go to `pytania.md` (ignored by git). Commitments to the client
are not in the repo.

---

## What the site does (scope)

1. **Trips in two languages** — the whole site in Polish and English.
2. **Booking without an account** — a form; the participant gets a
   confirmation email, the owner gets a notification.
3. **Booking management in the panel** — statuses, "deposit received",
   notes, export.
4. **Contracts** — a PDF generated from the booking, with the owner's
   uploaded signature, sent by email.
5. **Later, maybe: online payments** (Stripe — deposit through Checkout, the
   status set by the webhook). Not now; nothing in the data model may block it.
6. **Later: emails from the panel** — messages to the participants of a trip
   and, possibly, a newsletter. The data model of bookings must
   keep what this needs (the participant's `locale`, the trip, the status).

Design: **in progress** (17.12.2026) — a Claude Design project ("Enjoy the
Ride — strona www", the owner's claude.ai account); since 18.12.2026 in the
colours of **Agata's logo** (sky, navy and white — "Design tokens" below); all in
Quicksand (Agata's choice, 29.12.2026) but the subpages' titles, in the logo's Twigs. Done in code: tokens
(`app/(frontend)/globals.css`), header with the phone menu, footer, trip card,
list and page, home page (18.12.2026; its photo begins under
the white header; below the trips, glimpses of "Dlaczego z nami?", "O nas" and the
gallery — her order, 25.12.2026 — and a trust strip —
`components/pages/HomeSections.tsx`, each left out when its page is empty; a
mountain road stands between them, 23.12.2026; the strip waits for the
register number or a published guarantee, `lib/trustStrip.ts`), the two
turned photos on "O nas" (18.12.2026). Still a
placeholder: the other content pages' own layouts. The logo (18.12.2026) is
in the header, the dark footer, emails, the
panel, the contract PDF, the favicons and the link preview.

The project was drawn from a prompt that did not know the code: where it
differs from this file (anchors on the home page instead of the panel's pages,
a language BUTTON, invented company data), this file wins.

## Plan — stages

Each stage is its own branch and PR, with a `VERSION` bump.

| Stage | What | Notes |
|---|---|---|
| **0 — infrastructure** ✅ | Next + Payload, two languages, CI (lint, format, types, tests, build, audit, integration on Postgres), arm64 image, Deploy with migrations, Dependabot, backups, Cloudflare-only firewall | 12.12.2026; live since 19.12.2026 — enjoy-the-ride.eu on Oracle Ampere A1 (Frankfurt), behind Cloudflare; how it was set up: "Production setup" below |
| **1 — offer** | `Trips` complete (price, deposit, places, route, photos, programme), trip pages in both languages, home page, contact | data model and queries done (15.12.2026, #9); content pages editable in the panel — why us, FAQ, about, gallery, contact, three documents (17.12.2026); trip list and trip pages (17.12.2026), in the design's look (17.12.2026); home page (18.12.2026) — the photo until the drone video in January |
| **2 — bookings** | public form → `Bookings` (consent saved as TEXT + version), two emails, rate limit, statuses and "deposit received" in the panel, CSV export (the unsubscribe page and the action limit are in place — see "Emails") | form, collection, counted places, emails, bot traps, failed-email note (18.12.2026, #25); the trip's "Zapisy" tab and the CSV export (18.12.2026) — rule 39. Extra fields (diet, T-shirt, bike) wait for Agata (`pytania.md`) |
| **3 — contracts** | PDF from a template (`pdf-lib` + `@pdf-lib/fontkit`, a font with Polish glyphs), signature in a private collection, sent as an attachment, re-sent from the panel | skeleton done (18.12.2026, rule 41): the PDF from the booking, opened in the panel, marked "WZÓR ROBOCZY"; waits for Agata's template — then the text, the English copy, sending as an attachment |
| **4 — privacy** | privacy policy in both languages, retention and erasure of bookings | automatic retention of bookings done (18.12.2026); the policy itself moved to the panel — Agata's (19.12.2026, "Privacy policy" below). `abcwspinania/.claude/rules/accounts-and-privacy.md` |
| **5 — payments (optional)** | Stripe Checkout for the deposit, webhook → status | optional |
| **6 — broadcasts and newsletter** | "Wysyłki" in the panel: a message (PL + EN, each recipient gets their booking's language) to the participants of one trip or of all upcoming trips, a test send first; optionally a newsletter with its own consent (TEXT + version) and a real unsubscribe | broadcasts and the newsletter done (18.12.2026, rules 40 and 42). After stage 2 (no recipients before it); the newsletter sign-up form may come earlier, to collect a list from day one. Copy the shape from `abcwspinania` (`Broadcasts`, `BroadcastDeliveries`, `.claude/rules/broadcasts-and-emails.md`): a fixed recipient list per send, a queue that pauses at Brevo's daily limit (300 on the free plan, shared with every other email of the site), `replyTo` = Agata's mailbox, the newsletter from its own sender address (e.g. `newsletter@`) so spam reports do not hurt booking emails |

Settled: currency **PLN only**; domain **enjoy-the-ride.eu** (DNS at
Cloudflare). **The client's decisions, open questions and the working plan
live in `pytania.md`** (ignored by git — the repository is public): read it
at the start of a session, and put such things there, never here.

---

## Stack

| Layer | Technology |
|---|---|
| Application | Next.js 16.5 — App Router, TypeScript, Tailwind 4, Turbopack |
| CMS + panel | **Payload 3.96.0**, INSIDE the Next application |
| Database | PostgreSQL 18 |
| Email | Brevo HTTP API (own adapter, no nodemailer) |
| Deployment | Docker Compose + nginx, image from GHCR, Oracle Cloud **Ampere A1 (arm64)**, behind Cloudflare |

**One application, one process, one container**: site, panel (`/admin`) and
API (`/api`) are the same Next server.

### Collections and globals

| Collection | Slug | Public read | What for |
|---|---|---|---|
| `Trips` | `trips` | published | the offer (price, places — the panel's limit, the least participants — shown on the page, booking status, kind, difficulty — rule 48, what is / is not included, programme with per-day numbers, route, photos) — `/wyjazdy` ↔ `/en/trips`, a trip at `/wyjazdy/<slug>` ↔ `/en/trips/<slug>` |
| `Extras` | `extras` | **no** (seen through the trip that offers them) | "Dodatki" — the one list of extras (name, price, a choice such as sizes); a trip picks from it — rule 45 |
| `Media` | `media` | yes | photos; `alt` optional and localised |
| `GalleryPhotos` | `gallery-photos` | yes | photos on `/galeria` — a separate collection, not a flag in Media *(ABC rule 22)*; crop on, focal point off; a photo opens enlarged on the page (rule 43) |
| `Bookings` | `bookings` | **no** (create too — only the form's action) | one person = one booking: the person, birth date, home address, the trip, price and deposit of the day, consent and terms version, the extras chosen (rule 45), emergency contact, optional invoice details, discount code (stored only), the image consent, `locale` — what the contract (stage 3) is built from; rule 39 |
| `Broadcasts` | `broadcasts` | **no** | "Wysyłki" — messages to the participants of a trip or of all upcoming trips (rule 40) |
| `BroadcastDeliveries` | `broadcast-deliveries` | **no** | one row per address of a sent broadcast — the fixed list and the queue; hidden from the menu |
| `Messages` | `messages` | **no** (create closed to everyone, the panel too — only the contact form's action) | messages from `/kontakt`: name, email, optional phone, topic and trip, the text, status (nowa → w toku → załatwiona), the clause TEXT + version, a failed-email note; deleted after 12 months; rule 44 |
| `Newsletter` | `newsletter` | **no** (create too — only the footer's action) | newsletter sign-ups: address, language, status (pending → subscribed → unsubscribed), token, consent TEXT + version; rule 42 |
| `PrivateFiles` | `private-files` | **no** | files for the panel only — the stamp with signature for contracts; `uploads/private`, `no-store`, deliberately no `next/image` pattern or nginx cache block |
| `Users` | `users` | **no** | panel accounts — the ONLY `auth` collection |

| Global | Slug | What for |
|---|---|---|
| `HomePage` | `home-page` | the home page's first screen — heading, its ending in the accent colour, a line, the background photo (the drone video later); the next trips come by themselves; drafts (rule 38) |
| `WhyUsPage` | `why-us-page` | "Dlaczego z nami?" — intro + reasons; drafts (rule 38) |
| `FaqPage` | `faq-page` | FAQ — questions as an array (order by dragging); drafts |
| `AboutPage` | `about-page` | "O nas" — heading, intro, then PEOPLE (21.12.2026; Agata first): each a band, light blue and white in turn, with a role, a bio and one photo (cropped to a portrait, `.photo-lift`) or two (turned and overlapping, `components/TiltedPhotos.tsx`); an untranslated person shows in Polish on the English page (`lib/aboutPeople.ts`); drafts |
| `ContactPage` | `contact-page` | "Kontakt" text above the contact form (rule 44); the details beside it come from `site-config`; drafts |
| `PartnerList` | `partner-list` | "Partnerzy" — the partners' logos (name, file from Media, optional address), at the end of the home page (rule 49) |
| `TermsOfParticipation`, `FinancialGuarantee`, `StandardInformationForm`, `PrivacyPolicy`, `TermsOfService` | `terms-of-participation`, `financial-guarantee`, `standard-information-form`, `privacy-policy`, `terms-of-service` | the footer's documents (group "Dokumenty"); **every version kept** (`versions.max: 0`, history panel-only) — a booking points at the text in force (terms and the Standard Information Form, rule 39) |
| `ContractConfig` | `contract-config` | "Umowy" — the stamp with signature put into every contract; read by the panel only (`site-config` is public) |
| `DifficultyScale` | `difficulty-scale` | "Stopnie trudności" (group "Ustawienia") — the names and descriptions of the five steps of difficulty, one list for every trip (rule 48) |
| `SiteConfig` | `site-config` | contact details, social profiles (a full address, or the panel refuses it), the one deposit in percent (rule 47), company details (name, address, NIP, REGON with checksums — `lib/companyFields.ts`, tour operator register no.) — the footer, the contract, and the controller named in the forms' clauses |

⚠️ **A global's slug must not end in "s"** — Payload strips it to name the
type (`site-settings` → `SiteSetting`). *(ABC)*

---

## ⚠️ Two languages — the rules

Polish is the default, at the root (`/`, later `/wyjazdy/…`); English under
`/en` (`/en/trips/…`). Every page lives in `app/(frontend)/[lang]/`; the
visitor never sees `/pl` — `src/proxy.ts` rewrites unprefixed addresses to
`/pl/…` and 308-redirects an explicit `/pl/…` back.

- **Interface texts** (buttons, headings, form labels, validation messages
  shown to the visitor) live in `src/i18n/dictionaries/pl.ts` and `en.ts`.
  `pl.ts` is the reference: its shape is the `Dictionary` type, so a missing
  English key **does not compile**, and a test fails on an empty string.
  Never hard-code visible text in a component.
- **Content Agata edits** is in Payload with `localized: true`. The config has
  **`fallback: false`** — deliberately: with a fallback a missing English text
  silently shows the Polish one and nobody notices it was never translated.
  Every query in `lib/content.ts` passes `locale` and `fallbackLocale: false`.
  ⚠️ **The one exception — the people on "O nas"** (decided 21.12.2026,
  Mateusz: a person must never vanish for want of a translation): on the
  English page a person's untranslated role or bio is the POLISH one, field
  by field, marked `lang="pl"` (`peopleOf`, `lib/aboutPeople.ts`). Nowhere
  else.
- **Slugs are NOT localised** (one segment for both languages). **Route
  names are** (`/wyjazdy` ↔ `/en/trips`): each page declares its
  `LocalizedPaths` (`lib/seo.ts`), from which come `canonical`, the
  `hreflang` alternates (with `x-default` = Polish) and the sitemap entry.
  A new page = an entry in `TRANSLATED_PAGES` (`lib/seo.ts`) — the sitemap
  and the language switch (`translatedPath`) both read it.
- **A page with a translated name = one folder per language** under `[lang]`
  (`o-nas/` and `about/`), each a three-line file over `pageRoute()`
  (`components/pages/pageRoute.tsx`), which 404s the folder under the other
  language. Shared names (`faq/`) serve both.
- **Pages with a parameter** (a trip) go into `translatedPath` by hand
  (`tripPaths`), so the language switch keeps the visitor on the same trip.
- **Content pages from the panel** (`components/pages/`): an array row's
  texts are per language while the row is shared, so an untranslated row is
  skipped (`filledRows`, `lib/pageContent.ts`), and a page with nothing in
  this language shows "being prepared" AND `noindex`.
- **The panel itself** is Polish by default, English selectable per account.
  Labels and descriptions in collections are written in Polish (Agata reads
  them).
- **Emails go in the participant's language** — `locale` on the booking
  (the form's language) picks the template; in English the email sets its
  own `List-Unsubscribe` with the `/en` page (`lib/bookingEmails.ts`).
- **⚠️ The proxy rewrite passes through the proxy twice** (measured
  12.12.2026, Next 16.5.0, standalone): the second pass sees `/pl/…`, and the
  "drop /pl" redirect looped. The rewrite marks the request with
  `x-locale-rewritten`. Covered by `tests/integration/routing.int.ts` — run it
  after every Next upgrade.
  ⚠️ The marker is honoured ONLY for `/pl/…` (the second pass): a server
  action's `redirect()` makes Next fetch the target with the action request's
  headers, marker included, and a blanket "marked, skip" gave a 404 on every
  Polish address after the newsletter's confirm and unsubscribe buttons
  (found 20.12.2026; English addresses carry a prefix and were fine).
- **⚠️ Next must not guess a page from its address**
  (`experimental.optimisticRouting: false` in `next.config.ts`, 23.12.2026,
  Next 16.5.3): a Polish address has no prefix, so an English page took
  `/wyjazdy` for `/[lang]` and requested it in an endless loop — `/en/trips`,
  `/en/why-us`, `/en/faq` and `/en/about`, for as long as they stayed open.
  No test sees it (the loop is in the browser): **after every Next bump** open
  `/en/trips` with the network tab — about 50 requests, then silence.
- **`dynamicParams = false` is NOT used on `[lang]`**: the image build strips
  pages baked without a database (rule 2 below), and with `false` Next answers
  404 for a stripped page instead of rendering it.
- **Unknown addresses** get the site's 404 through `[lang]/[...rest]` — with no
  `app/layout.tsx` a nested `not-found.tsx` never renders for unmatched URLs.
- **404 in the right language**: `not-found.tsx` gets no `params`. The proxy
  sets `x-site-locale` on every page request, and a `not-found.tsx` in a
  DYNAMIC segment reads it (`[...rest]/not-found.tsx`, `wyjazdy/[slug]` and
  `trips/[slug]` via `TripNotFound`). ⚠️ Never read it in
  `[lang]/not-found.tsx`: that made every page under `[lang]` dynamic
  (measured 12.12.2026) — that fallback stays Polish. ⚠️ And never in an ISR
  segment's not-found: with the trip page ISR every unknown trip was a **500**
  "Page changed from static to dynamic at runtime" — standalone only, `next
  dev` hid it (17.12.2026). Hence the trip page is `force-dynamic`.
- **The 404 page** (22.12.2026, after abcwspinania's "Tej drogi nie ma w
  przewodniku", for cycling): `components/NotFoundContent.tsx`, used by every
  `not-found.tsx` — a navy band like the home page's first screen with a
  hand-drawn route breaking off behind the text, "Tej trasy nie ma *na
  mapie*" (the ending in sky), home and the trips, then "Najczęściej
  szukane": cards to the trips, why us, FAQ and contact, the labels from
  the menu's dictionary keys. Texts in `notFound` in the dictionaries.
- **Every 404 comes as Next's `__next_error__` shell**: the server HTML has no
  body, the content is in the RSC data and the browser draws it (seen
  17.12.2026 in dev and standalone, on `main` too; status 404 is right).
  Looked at 19.12.2026 (standalone build, `/nie-ma-takiej`, `/en/nope`,
  `/wyjazdy/nie-ma`): status 404 and `noindex` are there, the `<body>` is an
  empty `<div hidden>`, the flight data holds the whole not-found tree (the
  `<h1>`) and ends with `E{"digest":"NEXT_HTTP_ERROR_FALLBACK;404"}`; no
  CSR-bailout marker, nothing in the server log. Not what Next's docs
  describe (the not-found UI "renders in the response"). Impact is small — a
  browser with JavaScript shows the page, crawlers drop a 404 anyway; only
  a visitor without JavaScript sees a blank page. **Cause: Next itself**
  (22.12.2026, Next 16.5.3): a minimal app with nothing of ours — a root
  layout, a page calling `notFound()`, a `not-found.tsx` beside it or above
  it — gives the same `__next_error__` shell; only a URL no route matches
  renders its 404 in the HTML. Ruled out here one by one: `headers()` in the
  not-found, `revalidate`, header/footer, `generateStaticParams`,
  `generateMetadata`, `viewport`, the proxy, the `@/jsx` runtime, the
  `[lang]` segment. Not worked around on purpose: `global-not-found.js`
  (experimental, bypasses the layout) would cover only unmatched URLs — it
  means dropping `[...rest]` — and a missing trip would stay blank. **After
  every Next bump** check `curl -s localhost:3000/nie-ma-takiej | grep -o
  '<html[^>]*>'`: `id="__next_error__"` = still broken. Tests check the text
  in the response, not a rendered `<h1>`.
- **A trip exists in a language once it has a title there** — otherwise 404,
  off the list, out of the sitemap, and no `hreflang` pair to it
  (`alternates(…, available)`).
- **`canonical`/`hreflang` per page, never in the layout** — a layout's
  `alternates` is inherited by every page and each would call the home page
  its canonical address.
- `PageProps` / `LayoutProps` (Next's generated helpers) are NOT used: CI
  type-checks before `next build`, when `.next/types` does not exist.

### Code in English, content in Polish/English *(ABC)*

Code, comments, test names, slugs, field names, `select` values, commit
messages, workflows and this file — **English**. Panel labels and
descriptions — Polish. Visible site text — in the dictionaries / panel, both
languages.

---

## ⚠️ ARM architecture *(ABC)*

Production is **Oracle Ampere A1 = aarch64**. The `docker` job runs on
`ubuntu-24.04-arm` and builds `platforms: linux/arm64`. An amd64 image starts
with `exec format error` — visible only on the server. Tools that pull the
image default to amd64 (hence `TRIVY_PLATFORM: linux/arm64`).

⚠️ **ARM runners and a private repository**: if GitHub refuses
`ubuntu-24.04-arm` for this repo, go to `ubuntu-latest` +
`docker/setup-qemu-action` (pinned to a SHA) + keep `platforms: linux/arm64`.
Slower, works.

Local check (native on Apple Silicon):

```bash
docker buildx build --platform linux/arm64 -t enjoytheride:local --load web
```

## ⚠️ PostgreSQL 18 — mount at `/var/lib/postgresql` *(ABC)*

Not `/var/lib/postgresql/data` — postgres 18 keeps data in `18/docker` and
with the old mount the container does not start. A major bump is a **data
migration** (dump → new volume → restore; keep the old volume declaration),
blocked in Dependabot in BOTH compose entries.

## Schema migrations — Deploy runs them *(ABC)*

1. Change a collection → 2. `npm run generate:types` (committed, CI checks)
→ 3. `npm run migrate:create <name>` → 4. merge, CI builds the image →
5. **Deploy**: `prepare` (pull) → `migrate` (SSH tunnel to the database on the
server's loopback) → `release` (`up -d`). A failed migration leaves the old
version running.

- Migrations run from the runner through a tunnel because the standalone
  image has no Payload CLI; a second image with tools would cost ~1 GB of
  disk per version.
- With an explicit version (rollback) migrations are skipped. Down
  migrations never run by themselves.
- **`push` mode (dev) blocks migrations**: `npm run dev` writes a `dev` row,
  after which `payload migrate` asks an interactive question that **hangs
  forever** without a terminal. Locally: `docker compose down -v && docker
  compose up -d && npm run migrate`. In production the Migrate workflow stops
  if it finds the row; `timeout 300` is the second line of defence.
- **Do not trust a generated migration until it passes on a database from
  `main`** (and `migrate:down` too): a new enum value used in the same
  migration fails (`unsafe use of new value` — `ADD VALUE` goes into a
  separate, earlier migration); removing a `select` value casts rows with old
  values and fails in production (column → `text`, `UPDATE`, then the type);
  a new collection's generated `down` drops its table first and then fails on
  the constraint gone with it (24.12.2026 — the constraint goes first).
  Details and templates: `abcwspinania/CLAUDE.md`, "Schema migrations".

## Library versions — what must NOT be bumped *(ABC)*

- **TypeScript 6.x** — typescript-eslint does not support 7 yet.
- **ESLint 9.x** — `eslint-plugin-react` uses an API removed in 10.
- **All Payload packages in one exact version** (no `^`), one Dependabot
  group. Manual bump with ERESOLVE: drop `node_modules/payload` and
  `node_modules/@payloadcms/*` from the lock file, then `npm install`.
- **Next 16, graphql 16** — Payload's peers; majors blocked.
- **Next's upgrade reminders for AI tools are off** (`experimental.agentUpgrade:
  false`, 01.01.2027): `next dev` wrote them into `web/AGENTS.md`. The audit
  gate and Dependabot report holes in Next.
- **Node 26**: `FROM node:26-alpine` in `web/Dockerfile` AND `node-version: 26`
  in `ci.yml` (three places: two CI jobs + `migrate.yml`). Major blocked in
  Dependabot. Payload 3.96 wants **≥ 26.13.1** locally (`nvm install 26`).
- **Audit gate** `web/scripts/audit-gate.mjs` (`npm run audit`): high/critical
  in production dependencies, minus listed advisories, each with a reason.
  Today: two `happy-dom` entries (unreachable, not in the image) — remove when
  `npm ls happy-dom` shows ≥ 21.0.4. A fixed advisory fails as `STALE`.
- **`dompurify` forced** through `overrides["monaco-editor"]` — remove when
  `npm ls dompurify` under `monaco-editor` is ≥ 3.5.0 without it (checked
  15.12.2026, Payload 3.96: `monaco-editor` 0.58.0 still pins 3.4.17).
- **On every Payload bump**: the two above, `curl -sI localhost:3000/ | grep -i
  critical-ch` empty (and present on `/admin`), the boilerplate in
  `app/(payload)/` vs the `templates/blank` of that version.

---

## Cookies — none that need consent *(decided 17.12.2026)*

No cookie banner and no "cookie settings": the site sets only what it needs
to work (the panel's session; for panel accounts only, the preview's
draft-mode cookie `__prerender_bypass`), which the privacy policy (Agata's) describes. Hence:
the home video is served from our server, not YouTube/Vimeo; social profiles
are plain links (`components/SocialLinks.tsx`, the networks' own glyphs
from Simple Icons — never redrawn — and the `@name` read from the link,
`lib/social.ts`), never embedded feeds; maps
are images/OpenStreetMap, not Google Maps; visitor statistics, if ever, are
cookieless (Cloudflare Web Analytics). A Meta pixel or Google Analytics would
bring the banner back (the question is open — `pytania.md`).

## Privacy policy *(in the panel since 19.12.2026)*

`/polityka-prywatnosci` ↔ `/en/privacy-policy`: **Agata's document, written
and published by her in the panel** (`privacy-policy`, group "Dokumenty",
every version kept) — decided 19.12.2026. **The site carries no policy text of
its own**: the earlier one, written from the code (stage 4, 18.12.2026), is
in git history (`components/pages/PrivacyPolicyPage.tsx`, last in 884e8f3)
and is NOT to come back unless she asks for it as a base. Until she
publishes in a language, that page says "being prepared" and is `noindex`
(`legalDocumentPage`); it is `force-dynamic`, so a published text shows at
once.

- **She is the controller** (decided 18.12.2026), as a sole trader, and a
  lawyer: legal questions are hers (19.12.2026). Her company's details and
  the contact email come from `site-config` — the repository is public and
  holds none of them. The forms' clauses name the controller from there and
  link to the policy page.
- ⚠️ **What the code does with personal data is described for her, not by
  her tool**: the technical note (a Word file Mateusz hands over; the
  generator is not in the repo) lists fields, places, recipients, periods and
  mail. **Change what the site does with personal data — new field, new
  service that sees data (Stripe, analytics), a changed period in
  `lib/privacy.ts`, backups in `deploy/RESTORE.md`, logs in `x-logging` — and
  tell Agata before the deploy** (Mateusz writes to her; she updates the
  policy). Tests cannot see a mismatch. Mateusz also promised to report such
  changes (`pytania.md`).
  **Not yet told (form v2, 21.12.2026 — Mateusz hands it over when the
  application is done):** emergency contact (a third person's name and
  phone), invoice details (name, address, NIP), the discount code, the
  image consent (withdrawable), the marketing box that signs up to the
  newsletter, phone with a country prefix, house/flat number split; since
  0.34.0 the extras chosen, with the size where there is one. The
  booking clause's list of data (`lib/consent.ts`) is hers to widen.
- **The booking clause is an ACKNOWLEDGEMENT, not a consent** (since
  18.12.2026, version `2026-12-18b`): a booking is a step BEFORE a contract,
  which comes with the payment (Agata, 21.12.2026). Its words
  `PRIVACY_LINK_TEXT` become the policy's link on the form; the stored text
  stays plain (rule 16). The field is still named `consent`. On 21.12.2026
  Agata briefly asked for a consent wording (version `2026-12-21`, live in
  0.28.1, no booking saved under it), then returned to this acknowledgement
  herself: art. 6(1)(b) covers the steps taken at the person's request even
  when no contract follows. Do not bring the consent back without her. The clauses
  (booking, contact, newsletter) are Agata's to review; a change of wording is
  a new version.
- **Health data**: the form does not ask; the "Uwagi" hint says not to write
  it there. Collecting diet/allergies properly needs a separate explicit
  consent — part of the extra fields in `pytania.md`.
- **Retention is automatic** (`lib/retention.ts`, `lib/dailySweep.ts`): every
  night at 04:00 Polish time (`instrumentation.ts` → a timer in the server
  process, as in abcwspinania — not Payload's job queue) bookings past
  their period are ANONYMISED: names, contact, address, birth date, notes
  and the stored clause cleared, `fullName` = "Dane usunięte",
  `anonymizedAt` set; trip, status, language, amounts and the "Skąd o nas
  wiesz?" answer stay. With a payment or cancelled — to 31 December of the
  third year after the trip (art. 118 KC: the limitation ends with the
  calendar year — Agata, 18.12.2026); no payment ("zgłoszony", waiting
  list) — 12 months. Through `payload.db.updateOne` (the
  collection would refuse the empty names). Contact-form messages are
  DELETED 12 months after they were sent (`CONTACT_MESSAGE_MONTHS`,
  `sweepOldMessages`). The Excel export leaves them
  out. `npm run sweep` runs it now. Covered by `retention.int.ts`.
- Covered by `tests/integration/privacy.int.ts` (the page is "being prepared"
  until she publishes, a published text shows at once, the forms link to it).

## Code rules

Carried over from `abcwspinania` (its rule number in brackets):

1. **All content goes through `src/lib/content.ts`** (Local API). (1)
2. **The empty fallback is deliberate** — `next build` runs without a
   database. The Dockerfile then **removes the pages baked that way**
   (`scripts/drop-build-time-pages.mjs`), or the first visitor after every
   deploy sees empty sections. The script fails the build if it finds nothing
   to remove — fix it on a Next upgrade, do not delete the step. (2)
3. **Every collection query gives `limit`** — Payload's default is 10. (3)
4. **Pure helpers stay apart from `content.ts`** (it pulls in Payload, so
   `node --test` cannot import it). (4)
5. **Permissions in code — every collection declares ALL operations, never
   `Boolean(req.user)`** (`src/lib/access.ts`). Payload's default for an
   undeclared operation is "anyone logged in". `src/lib/access.test.ts` walks
   `collections/index.ts` — **add new collections THERE**, never straight to
   `payload.config.ts`. (5, 28)
6. **Payload types are committed** and checked in CI. (6)
7. **Metadata through `generateMetadata()`**. (7)
8. **Collapsed content must be in the HTML** (`hidden`, not `{open && …}`). (9)
9. **Fonts with `latin-ext`**. (10)
10. **Exactly one `<h1>` per page**. (11)
11. **Nothing uploaded through the panel gets `immutable`** — Payload does not
    hash file names. (13)
12. **`upload.limits.fileSize` = `client_max_body_size` in nginx** (25 MB). (14)
13. **Uploads directory from `process.cwd()`** / `UPLOAD_DIR`. (15)
14. **Validation on the server**, in pure functions (`lib/validation.ts` from
    stage 2; trip fields: `lib/tripFields.ts`), called from the server action
    or the field's `validate`. (16)
15. **Server actions call Payload with `overrideAccess: false`**. (17)
16. **GDPR consent saved as TEXT + version**, the same string under the
    checkbox and in the database — in both languages. (18) The booking's is
    an acknowledgement of the privacy policy — see "Privacy policy".
17. **CSP set by the application (`next.config.ts`), never nginx**. (19)
18. **`alt` optional; every image renders `alt={media.alt ?? ''}`**. (20)
19. **A collection with uploads needs TWO more entries**: `images.localPatterns`
    in `next.config.ts` (else `next/image` throws → 500) and a `location`
    block in `deploy/nginx.conf` (cache). (23)
20. **Large photos: the original through Next's optimiser; cards stay on
    `medium`** (750 px). The original is re-saved at most 2400 px WITHOUT
    metadata (`resizeOptions`, 22.12.2026: a phone photo's GPS must not be
    served) — judge shape by `medium`. Don't pass `quality`. (24)
21. **`importMap.js` is generated — not formatted**. (25)
22. **Every cropped panel photo gets `objectPosition` from its focal point**;
    crop tool off in `Media`. (26)
23. **The site shows only PUBLISHED trips** — every query on a collection with
    drafts filters `_status: published` itself. (29) The one exception is the
    panel's preview (rule 37). Content pages with drafts: the site reads the
    global's own row = the published text (rule 38).
24. **Only web image types in uploads** (`WEB_IMAGE_TYPES` — no HEIC). (30)
25. **Dates of trips are calendar days in POLISH time** (decided 15.12.2026):
    "today" is the Polish day — `startOfPolishDay` from `lib/polishDay.ts`,
    never `setUTCHours(0,0,0,0)` (the server runs on UTC). A trip stays
    listed through its last day (`getUpcomingTrips`). (31)
26. **Polish typography is applied by the JSX runtime, not by hand** — no
    one-letter word (a, i, o, u, w, z) at the end of a line. `tsconfig`
    `jsxImportSource: "@/jsx"` runs every string child (elements and
    components) through `fixOrphans()` (`lib/typography.ts`, the no-break
    space as the `\u00A0` escape); rich text from the panel goes only through
    `components/RichText.tsx` (ESLint blocks Payload's `RichText` elsewhere).
    No justified text — the editor has no alignment tool, and its headings
    start at H2 (`payload.config.ts`), so a text never adds a second `<h1>`.
    Styling of rich text: `.rich-text` in `globals.css`. (32)
27. **The OG image is a plain file** (`public/logo/gradient-link.png`, the logo
    whole on white, set in `[lang]/layout.tsx` — 27.12.2026); a per-page image (a
    trip's photo) would go through an ordinary route
    `app/(frontend)/og/route.tsx`, never the `opengraph-image.tsx`
    convention — that one lost `og:image` on some subpages. A page that sets
    its own `openGraph` replaces the layout's whole object: repeat `images`. (8)
28. **Unique SVG filter / gradient `id`s** — a duplicate `id` across
    components makes one filter silently override another. (12)
29. **Files in `public/` get their cache from `next.config.ts`**
    (`STATIC_MEDIA_CACHE`, a week, no `immutable` — change a file, change its
    name). Only `/images/` and `/logo/` are covered; a new folder needs an
    entry there. Not in nginx: one source, one header. (13)
30. **Pages have an error boundary** — `[lang]/error.tsx`, texts in the
    dictionaries, the language from `useParams()`. Next 16.3+: the prop is
    `retry`, not `reset`, and `error` is `unknown`. Never name the component
    `Error` (it shadows the global — `lib/errorDigest.ts`).
31. **The owner hears about every panel account change** — `Users.ts` hooks
    email the old and new address after a password or address change (Payload
    does not ask for the current password). Covered by
    `tests/integration/panelAccount.int.ts`.
    Panel passwords have at least 12 characters (`PANEL_PASSWORD_MIN`), checked in
    TWO hooks: `beforeValidate` for the panel, `beforeOperation` for the emailed
    reset link, where Payload shows `beforeValidate` no password. The reset
    email is ours, with the address from `PUBLIC_URL`.
32. **Money in whole PLN** — `price` is an integer in złoty, validated in
    `lib/tripFields.ts` (no grosze), and the deposit is rounded to one (rule
    47). A Stripe Checkout (stage 5) multiplies by 100 itself. Prices are per
    person.
33. **No field named `status` on a collection with drafts.** Its enum would
    be `enum_<slug>_status` — the name Payload already gives `_status`, and
    the generated migration silently REUSED the drafts' enum (`ADD COLUMN …
    "enum_trips_status" DEFAULT 'open'` fails). Hence `Trips.bookingStatus`
    (17.12.2026). Read every generated migration for a type it did not create.
34. **Colours only through the tokens** — `bg-accent`, `text-muted`,
    `border-line`, … from `@theme` in `globals.css`; never a hex value or
    Tailwind's palette (`neutral-*`) in a component. `sky` is never text on
    a light background (2.5:1), only decoration; the one exception is the end of a
    subpage's title (its gradient). `danger` is
    for ERRORS only (a message under a field, an invalid field's ring, a form's
    summary): the logo has no warning colour, and a navy message read as
    ordinary text — a refused contact form looked as if nothing had happened
    (19.12.2026). Places Tailwind does not reach repeat the hex with a pointer to `globals.css`:
    the emails (`lib/email/layout.ts`), the manifest and `themeColor`.
    A dark ground with links on it sets `[--focus:var(--color-on-ink)]`: the keyboard's focus
    ring is navy by default, so on navy nobody saw it (28.12.2026).
35. **Headings take the display face from the base layer** (`h1`–`h4` in
    `globals.css`); a component sets only size and leading.
36. **The header's current-page mark compares `visiblePath(usePathname())`**:
    on the server `usePathname()` returns the proxy's rewrite (`/pl/…`), in
    the browser the visible address — compared raw, the mark existed only
    after hydration (17.12.2026).
37. **A draft reaches the site only through the panel's preview**
    (18.12.2026): "Podgląd" on a trip (`?slug=`) or a content page
    (`?page=`) → `/api/draft-preview` (panel session checked) → Next's draft
    mode → the page reads `draft: true`. The page asks `isPreviewRequest()`
    (`lib/preview.ts`), which wants BOTH the draft-mode cookie AND a live
    panel session — the cookie alone is one value per build and outlives a
    logout. Never pass `draft: true` from anything the visitor sends. A
    preview is `noindex` and shows a banner whose exit is a plain `<a>` (a
    `<Link>` prefetch would end it). Covered by
    `tests/integration/preview.int.ts` and `pageDrafts.int.ts`.
38. **Content pages with drafts go through `draftablePage()`**
    (`globals/draftablePage.ts`, 18.12.2026: home, why us, FAQ, about, contact):
    drafts on, `read: publishedOrAdmin` — with `anyone` the REST API's
    `?draft=true` handed the draft to anybody (seen in a test) — and the
    preview button. A new one also needs an entry in `PREVIEW_PAGES`
    (`lib/previewPaths.ts`) and `preview:` on its `PageDefinition`; only then
    does `pageRoute` ask about draft mode. The site reads the global's own
    row, which a draft save never touches — but "Unpublish" marks that row
    `draft` and KEEPS the text, so `getPageContent` treats such a row as no
    content (seen red in a test before the check). **The documents (terms, guarantee,
    rules) have NO drafts on purpose**: their version history is the record
    of what a participant accepted (stage 2).

39. **Bookings** (stage 2, 18.12.2026; from abcwspinania, see its
    `.claude/rules/bookings-and-camps.md`). **One person = one booking**
    (decided 18.12.2026) — each has their own consent, contract and deposit;
    "Z kim jedziesz" pairs people for rooms. The form is
    `/wyjazdy/<slug>/zapis` ↔ `/en/trips/<slug>/book` (noindex, dynamic,
    the language switch keeps the trip). Adults only: 18 on the trip's FIRST
    day; no PESEL — a birth date is what insurance needs. The address is
    for the contract, checked for presence only (participants abroad).
    - **The booking goes in a TRANSACTION with a lock on the trip**
      (`lib/bookingService.ts`, `pg_advisory_xact_lock`): count and save are
      two steps, and without the lock five people at once all got the last
      place (`bookings.int.ts` is red without it — checked). Never move the
      count or the duplicate check out of it.
    - **Places are COUNTED**: `places` minus bookings in `ACTIVE_STATUSES`
      (zgłoszony, zaliczka wpłacona, opłacony). None left = "Brak miejsc" on
      the site and new bookings go on the waiting list, whatever the panel's
      `bookingStatus` says; Agata's own "Brak miejsc" closes a trip too,
      "Ostatnie miejsca" stays hers (`tripBookingStatus`). **While somebody waits, the trip
      stays full** (26.12.2026, Mateusz): a freed place goes to the waiting list
      first, so new bookings join its end until Agata gives everyone waiting a place
      or a cancellation; her email and the "Zapisy" tab say so. Lists are ISR, so
      their label lags up to 5 minutes; the trip page and the form count live.
      When the places run out while somebody fills in the form, they are told and
      send again (`WAITLIST_FIELD`, a hidden field, 25.12.2026): before, the page
      said "booked" and only the email said "waiting list".
      Nobody is moved up from the waiting list automatically: **"Zwolniło się
      miejsce"** (`lib/waitlistNotice.ts`, 18.12.2026, from abcwspinania) emails
      Agata the waiting list in order when a place comes back while people
      wait — a booking that stops holding a place (`tripWithFreedPlace`:
      cancellation, waiting list, another trip, deletion), more places or
      "Brak miejsc" lifted on a PUBLISHED trip. Not for her own "Brak
      miejsc", a trip already over, or without `ADMIN_NOTIFY_EMAIL`. The
      trip hook compares with the trip AS PUBLISHED, read in `beforeChange`
      and passed on `req.context` (after a draft, `previousDoc` is the draft;
      a nested `findByID` replaces the hook's `context` object — both seen
      red). Covered by `waitlist.int.ts`.
    - **The same PERSON twice on one trip** answers like a new booking, with
      no new entry and no emails — a different answer would tell anyone who
      typed an address whether its owner is going. The same person = the same
      address, first name and birth date (`samePerson`, `lib/bookings.ts`,
      25.12.2026): by the address alone the second of a couple with one mailbox
      got the thank-you and no booking. An unknown birth date is never the same:
      a second row beats a lost person. The email is normalised IN the service
      (the query compares exactly).
    - **No "add another participant" button** (Agata, 26.12.2026): it was built
      on 25.12.2026 (#79) and removed before it went live. The lead above the
      form says that each person fills in their own.
    - **Price, deposit and its percent are copied onto the booking** at booking
      (and by the hook for one added in the panel): the contract shows what
      this person agreed to, not today's price.
    - **Consent** (`lib/consent.ts`): one function builds the clause for the
      page and the action, with the organiser from `site-config`; stored as
      `[version lang] text`. The **terms of participation** are asked for only
      once published in that language; the booking keeps which version
      (`getTermsInForce`).
    - **The Standard Information Form** (19.12.2026, Agata's request): a
      document of its own (`standard-information-form`, `/standardowy-formularz-
      informacyjny` ↔ `/en/standard-information-form`) and a SEPARATE required
      box on the form, asked for once the text is published in that language
      (`getStandardInformationFormInForce`, both through `getDocumentInForce`).
      The booking keeps which version (`sfiVersion`). Why: art. 41 of the
      package travel act puts the burden of proving the duty to inform on the
      organiser — the confirmation is that proof, so the history of versions
      must never be pruned (`versions.max: 0`). Not yet in the contract's text
      (waiting for Agata's template).
    - **No public create**: `POST /api/bookings` would skip the checks, the
      consent and the rate limit. The action calls `actionAllowed()` first,
      and `bookingAllowed()` (6 bookings per address, one back every 10 min)
      before saving.
    - **Bot traps** (`lib/formGuard.ts`, 18.12.2026): a honeypot field and a
      signed render time (HMAC with `PAYLOAD_SECRET`, at least 3 s to fill
      in). The honeypot or a forged stamp gets the SAME thank-you and
      nothing is saved or sent; "too fast" asks to check and send again
      (autofill can be quick — a person is never dropped in silence). No
      third-party script, no cookie; Cloudflare Turnstile is the reserve.
      Tests that post the form wait `MIN_FILL_MS`.
    - **Emails after the commit**, each on its own — a failure never undoes a
      booking. No email for a booking Agata adds in the panel.
    - **"Mail, który nie doszedł"** (as in abcwspinania): no queue, no
      retry. A failed send (the confirmation or Agata's notice) is written on
      the booking in plain words (`lib/email/failure.ts`: Brevo's daily
      limit, a bad address, no connection); an open issue is added to, not
      replaced. The list shows "N zapisów z mailem, który nie doszedł"
      (`EmailIssuesNotice`), the booking has "Wyślij potwierdzenie ponownie"
      (endpoint `/api/bookings/:id/resend-confirmation`, panel only), which
      ticks "Załatwione" on success — e.g. the next day after the limit.
    - **A trip with bookings cannot be deleted** (`Trips` `beforeDelete`).
    - **The form's texts travel to the client as props**, so every message is
      in the page's data whatever happened: tests assert RENDERED elements
      (`role="status"`, `id="…-error"`), never a dictionary string alone.
    - **The trip's "Zapisy" tab** (18.12.2026): taken places, links to the
      bookings list filtered to the trip (`where[and][N]`, one field per
      condition — abcwspinania), the "Zapisani" join, and "Pobierz listę
      uczestników (Excel)" = `GET /api/trips/:id/export` (`lib/tripExport.ts`,
      panel only): CSV for Polish Excel (`lib/csv.ts` — BOM, semicolons,
      formula guard, phone as `="…"`), places first, then the waiting list,
      then cancellations.
    - ⚠️ **Every query of `trips` outside the panel passes `joins: false`.**
      The Local API (overrideAccess) returns the join IN FULL — every
      participant's name, email and address on each trip object; one client
      component given `trip` would put them in the page (seen red in
      `bookings.int.ts` before the guard). REST for visitors is safe (no
      read access to bookings), the server's own queries are not.
    - **"Skąd o nas wiesz?"** (`source`, 18.12.2026, Agata's wish): an
      optional list (`BOOKING_SOURCES` in `lib/bookings.ts` — one list for the
      form, the panel, Agata's email and the export; the visitor's words in
      the dictionaries' `booking.sources`). An answer off the list is no
      answer, never an error. It survives anonymisation (the policy says so):
      alone it names nobody, and it is what the statistics are for.
    - **The form's second version** (21.12.2026, `feat/booking-form-v2`; Agata's
      19.12 list, the final fields are still open — every field is ONE entry
      in `TEXT_FIELDS` / `MAX_LENGTH` (`lib/bookingForm.ts`) plus its column,
      label and the places below, so a change is cheap): street + house
      number + optional flat (`streetLine`, `lib/bookingAddress.ts` — the
      contract, Agata's email and the export read it; an old booking holds the
      number inside `street`); the phone is a prefix list (`PHONE_PREFIXES`) +
      the number, STORED as one string in `phone` (a number typed with "+"
      or "00" ignores the list, the hint under the field says so; a prefix off
      the list counts as none); a required emergency contact (name + phone —
      a THIRD person's data, the policy must say so); an optional invoice
      block (name, address, NIP with its checksum, `lib/companyFields`) —
      whole once started, the NIP only
      checked when given; a discount code, kept in capitals.
      ⚠️ **The code is only STORED** (`discountCode`): no price changes, Agata
      sets the booking's `price` and `deposit` by hand and her email says so. Questions for
      her (kind, limits, validity, the contract's price) wait in `pytania.md`.
    - **Two voluntary boxes** (never required, never an error):
      the **image consent** is stored ONLY when ticked — TEXT + version
      (`IMAGE_CONSENT_VERSION`), date, and `imageConsentWithdrawnAt` that
      Agata fills when someone withdraws; ⚠️ its wording is a DRAFT of mine —
      Agata's own words from 19.12 are not in the repository. The
      **marketing box IS a newsletter sign-up** (decided 21.12.2026): after the
      commit the action calls `subscribe()` — a pending row, the newsletter's
      own clause and the confirmation email with a button, nothing goes to the
      list until it is clicked (rule 42); a repeated booking signs nobody up,
      a failure never undoes the booking. The page shows the price and
      deposit before the send (no payment online — the contract and the
      transfer details come by email).
    - The anonymisation clears the new personal fields; the discount code
      stays, like the source (it names nobody). The CSV got the new columns
      at the END.
    - A bike or a T-shirt is an extra (rule 45). Not yet: diet (health data —
      waiting for Agata).

40. **Broadcasts — "Wysyłki"** (stage 6, 18.12.2026; from abcwspinania, its
    reasons in `.claude/rules/broadcasts-and-emails.md` there):
    `collections/Broadcasts.ts`, `lib/broadcasts.ts` (pure), `lib/broadcastSender.ts`
    (recipients, endpoints, queue), `components/admin/BroadcastPanel.tsx`.
    - **To whom:** the people booked on one trip, or everyone with a trip not
      yet over; places by default, the waiting list when ticked; one email
      per address, in the booking's language (English only when both its
      subject and text are written). To participants: service messages
      only — a promotion goes to the third audience, the newsletter (rule
      42), which only confirmed sign-ups get.
    - **The list is FIXED at "Wyślij"** (`queueBroadcast`): a
      `broadcast-deliveries` row per address, in a transaction with a lock on
      the broadcast — a double click queues it once (409), seen red without it.
    - **The queue is a timer in the server process** (`instrumentation.ts`,
      every 20 s, 20 emails per broadcast). One tick at a time: a flag on
      `globalThis` (Next bundles the timer and the endpoint separately) AND
      `pg_try_advisory_xact_lock(7403)` across processes. A row is marked
      sent only after Brevo accepted it.
    - **Brevo's daily limit PAUSES the whole broadcast for an hour**
      (`PAUSE_MINUTES`); then it tries again — every hour until the limit
      resets and the rest goes out, nobody clicking. A refused address fails
      alone; a network error retries that address in 10 min, 5 times.
      `brevo free = 300 a day` is shared with the booking emails.
    - **A sent broadcast cannot be edited** (`beforeChange`); "Zduplikuj" gives
      a copy that waits for a person's save or "Sprawdzone" (`copyUnreviewed`).
      The buttons are off with unsaved changes — the endpoints read the saved
      version. Without a Brevo key in production the buttons refuse (503).
    - **The editor's text → email through OUR converter**
      (`lib/email/richText.ts`): inline styles, every text escaped, links only
      http(s)/mailto/tel. `layout.ts` takes a ready `body` ONLY from it.
    - **Tests hold `LOCK_QUEUE`** and run the queue in their own process: the
      server they talk to ticks over the same database
      (`tests/integration/broadcasts.int.ts`).

41. **Contracts — a SKELETON** (stage 3, 18.12.2026; from abcwspinania):
    `lib/contract.ts` (the text as blocks, pure), `lib/contractPdf.ts` (A4,
    Inter from `public/fonts/` with its OFL licence, embedded WHOLE — a subset
    showed gaps in abcwspinania), `lib/contractService.ts` (booking + trip in
    Polish + `site-config` company + the signature from "Umowy"), endpoint
    `GET /api/bookings/:id/contract` (panel only, `private, no-store`, inline)
    behind "Umowa (PDF)" in the booking's sidebar.
    - **Until Agata's template is in, every page says "WZÓR ROBOCZY"** and
      nothing sends a contract to anyone. Blanks are in square brackets
      (`contractBlanks`); missing company details refuse with a list (409),
      an anonymised booking with 410.
    - Fonts are read from `process.cwd()` — in the image `/app/public/fonts`.
    - Next: the template's text, an English courtesy copy, sending it as an
      attachment (the Brevo adapter takes attachments) and re-sending.

42. **The newsletter** (stage 6, 18.12.2026; from abcwspinania, its
    `lib/newsletter.ts`): `collections/Newsletter.ts`, `lib/newsletter.ts`,
    `lib/newsletterAction.ts`, the footer's `components/NewsletterForm.tsx`,
    the pages `/newsletter/potwierdz` ↔ `/en/newsletter/confirm` and
    `/newsletter/wypisz` ↔ `/en/newsletter/unsubscribe`
    (`components/NewsletterPages.tsx`, noindex, not in `TRANSLATED_PAGES` —
    the language switch would drop the token).
    - **A consent, not the booking's acknowledgement**: its own clause and
      version (`NEWSLETTER_CONSENT_VERSION`, `lib/consent.ts`), stored as
      TEXT + version + language. A booking subscribes somebody ONLY through
      its own voluntary "newsletter" box (21.12.2026, rule 39) — never by
      booking alone, and still through the double opt-in below.
    - **Double opt-in with a BUTTON**: the form saves `pending` and emails a
      link; the page behind it has a button — a mail scanner opens links and
      would confirm in someone's name. Only `subscribed` gets a broadcast.
      Every answer of the form is the same ("check your inbox"); a second
      confirmation within 10 minutes is not sent; coming back after
      unsubscribing draws a new token and needs a new click.
    - **The footer form has the honeypot only**, not the signed render time:
      it sits on ISR pages, whose stamp could be signed with another
      secret — a person dropped in silence. Rate limit: `actionAllowed()`.
    - **The sign-up confirmation is from `newsletter@` too**, with `replyTo` =
      the owner (`subscribe()` in `lib/newsletter.ts`; it left from the bookings
      address until 20.12.2026 — only the broadcasts had the own sender).
      Every email the site sends to a person picks its sender on purpose:
      bookings `EMAIL_FROM`, the contact form's notice `kontakt@`, the
      newsletter and its confirmation `newsletter@` (`lib/email/senders.ts`).
    - **Sent as the third audience of "Wysyłki"** from `newsletter@`
      (`NEWSLETTER_FROM`, default `newsletter@` + the domain of `EMAIL_FROM`),
      so spam reports do not weigh on booking emails. Each email: an
      unsubscribe link at the bottom (`noteLink` in `layout.ts`) and
      `List-Unsubscribe` + `List-Unsubscribe-Post` (RFC 8058) to
      `/api/newsletter/unsubscribe?token=` — always 200. Unsubscribed between
      "Wyślij" and its turn = `skipped`.
    - **Retention, nightly** (`sweepPendingNewsletter`): unconfirmed after 7
      days deleted — counted from `consentDate` (each sign-up), not
      `createdAt`; an address confirmed once before goes back to
      `unsubscribed` instead, its proof kept; unsubscribed rows deleted 3
      years after (`lib/privacy.ts`). The policy says so.
    - **Every page has two forms now** (the booking page: the booking + the
      footer): tests that post a page's hidden inputs take them from ONE
      form (`formWith`, `hiddenInputs` in `bookings.int.ts`) — mixed, Next
      ran neither. Covered by `newsletter.int.ts`.

43. **An enlarged photo is a state of the ADDRESS** (19.12.2026, from
    abcwspinania's rule 21): `/galeria?zdjecie=<id>` ↔ `/en/gallery?photo=<id>`,
    and a trip's photos the same on the trip's page. `components/Lightbox.tsx`
    renders it on the server — counter, close, previous/next (wrapping), the
    original through the optimiser — every control a real link, so it works
    without JavaScript, one photo can be sent, and Back closes it.
    `LightboxBehavior.tsx` adds only what HTML cannot: Esc and the arrows
    (`router.push`, never `back()` — a sent link has no gallery behind it), a
    swipe on a phone, the focus trap, the scroll lock, and focus back on the
    tile of the photo last SHOWN. The decisions are pure and tested
    (`lib/gallery.ts`): an id no longer on the page opens nothing.
    - **A tile never links to the bare file** (it did: a 900 KB original,
      out of the site). The home page's strip opens its photo in the gallery.
    - **Only a page that sets `usesQuery` reads the query** (`pageRoute`):
      awaiting `searchParams` renders a page on every request — the gallery
      pays that, the other content pages stay ISR (check the build's route
      table). `canonical` is built from the path, so `?zdjecie=` is one page.
    - Tiles: `sizes` measured against the frame (384 px at 1440); only the
      FIRST photo eager — in columns the DOM runs down the first column.
    - The backdrop is the photo itself, enlarged, blurred and darkened
      (`bg-shade/45` over it — the controls stay readable), not a plain colour.
    - **Paging never flashes**: both images are `CrossfadeImage` — the old
      picture stays until the new one has LOADED (a remounted `<Image>` left
      the frame empty and the backdrop flashed — measured per frame: 12 empty
      frames from the cache, 200 on a slow network; now none). Then the photo
      is REPLACED in one frame, and only the blurred backdrop fades: a fade
      over a photo of another shape showed the old one around the new for
      ~180 ms — two photos overlapping. The neighbours are fetched while a photo is open,
      with the same `sizes`, so the arrow finds them cached. The photo fills
      its band with `object-contain` (no layout jump between shapes), hence
      no rounded corners on it.
    - Covered by `tests/integration/gallery.int.ts` (server HTML) and
      `lib/gallery.test.ts`.

44. **The contact form** (19.12.2026, from abcwspinania's `kontakt`):
    `/kontakt` ↔ `/en/contact` — the panel's text, then the form, the
    details from `site-config` beside it. `lib/contactForm.ts` (pure checks),
    `lib/contactAction.ts` (the server action), `lib/contactService.ts`
    (save + Agata's email), `components/ContactForm.tsx`,
    `collections/Messages.ts`, `components/admin/NewMessagesNotice.tsx`.
    - **Only the action creates a message**: `create: nobody`, the panel
      too (a message "from" Agata would store a clause nobody ticked —
      `access.test.ts` keeps the exception by name). The action: the
      `actionAllowed()` budget, the bot traps of rule 39 (the page is
      `usesQuery`, so dynamic — the signed render time is per request), the
      checks, `contactAllowed()` (5 messages per address, one back every 10
      min), then saves with `overrideAccess`.
    - **A web address in the name or message is refused** with a note to
      remove it (29.12.2026, from abcwspinania, where every spam message
      carried one; no spam here yet). A visible error, not a fake thank-you:
      a person may paste a link. In the MESSAGE a bare domain counts too
      (`lib/webAddress.ts`, 1.01.2027: spam got past `https://`/`www.`);
      an email address passes. The same rule lives in climbing and
      abcwspinania, so change all three.
    - **The clause is an acknowledgement** of the privacy policy (art.
      6(1)(b)/(f)), TEXT + version (`CONTACT_CONSENT_VERSION`) + language,
      like a booking's.
    - **No email to the sender** — a form that mails any address it is
      given is a spam relay. Agata gets the whole message with `replyTo` =
      the sender, so "Odpowiedz" answers the person; a failed email is
      written on the message (`emailIssue`), which is never lost.
    - **From `kontakt@`** (`CONTACT_FROM`, default `kontakt@` + the domain of
      `EMAIL_FROM` — the name chosen 19.12.2026; `formularz@` read as the
      booking form): a question from the site is told apart from a
      booking in her inbox. Senders live in `lib/email/senders.ts`, the
      newsletter's too. No mailbox behind it.
    - **"Zapytaj o ten wyjazd"** on a trip links `contactHref()` —
      `?wyjazd=<slug>` ↔ `?trip=<slug>` chooses the topic and the trip.
      A trip not published by the time it is sent is dropped from the
      message, never the message itself.
    - **A refused send takes the visitor to what is wrong**
      (`useRevealOnError`, both forms): the first `aria-invalid="true"` field,
      centred and focused, else the summary (`tabIndex={-1}`). Measured on the
      built app with JavaScript running (headless Chromium): before, focus
      fell to `<body>` and in the booking form the first error sat 668 px
      ABOVE a 700 px screen. The markup it relies on is asserted in
      `contact.int.ts` and `bookings.int.ts`; the behaviour itself has no
      automated test (the repo has no browser tests). To re-measure: build,
      copy `.next/static` and `public` into `.next/standalone` (CI does;
      without them the page runs WITHOUT JavaScript and every such
      measurement is wrong), start it, drive it with Playwright.
    - **The thank-you is brought into view too** (`FormDone`, both forms,
      25.12.2026): the form goes, the scroll position stays, and the visitor was
      left at the footer with the thank-you 1032 px above a phone's screen.
      Measured in a browser, like the refusal; no automated test sees it.
    - **Every list in a form is a `KeptSelect`** (ESLint refuses a bare
      `<select>`): after a refused send React resets a `<select>` to its FIRST
      default, not to the kept value — "+420" went back to "+48" in silence and
      the topic was lost (found 24.12.2026 in a browser; the server's HTML is
      right, so no test here sees it).
    - The list shows "N nowych wiadomości"; status by hand after replying.
    - Covered by `tests/integration/contact.int.ts` and
      `lib/contactForm.test.ts`.

45. **Extras — "Dodatki"** (24.12.2026): `collections/Extras.ts` is one list
    (name in both languages, price, a note, a choice such as sizes); a trip
    offers some of them (`Trips.extras`, its own price when given).
    `lib/extras.ts` (pure, also in the browser), `lib/bookedExtras.ts`
    (a booking's extras in words), the form's fieldset, the trip's aside.
    - **One amount for the whole trip, always added to the price** (decided
      24.12.2026); 0 = "bez dopłaty". The deposit counts them too (rule 47).
    - **`Bookings.price` INCLUDES the extras**, and `Bookings.extras` are
      copies: name and option in Polish (panel, contract, Excel), `label` as
      the participant read it (their emails). A row changed in the panel loses
      its `label` (`withCurrentLabels`), or the email named the old size.
      Agata corrects the price and the deposit by hand after such a change.
    - The browser's sum is only shown; `createBooking` counts it from the trip.
      **A price, deposit or extra changed while the form was open is shown
      first** (`offerKey`, a hidden field): the action calls `refresh()` and
      answers "changed", nothing booked.
    - An extra (or its every option) not translated is not offered in that
      language.
    - Anonymisation keeps them, like the amounts: they name nobody.
    - `has-[input:checked]`, never `has-checked`: a `<select>`'s chosen option
      is `:checked` too, and an unticked extra looked ticked.
    - The Excel columns came at the END. Covered by `lib/extras.test.ts`,
      `lib/bookedExtras.test.ts` and `bookings.int.ts` ("extras: …").
46. **A field's own `validate` REPLACES Payload's, `required` included**
    (24.12.2026): a trip could be published with no price, places or end date.
    A check on a required field refuses an empty value itself
    (`lib/tripFields.ts`); saving a draft runs no checks.
47. **The deposit — one percent for every trip** (25.12.2026, Agata's remark):
    `site-config.depositPercent` ("Zaliczka (%)", 30 by default, 0 = none and
    nothing is said of it), of the price INCLUDING the extras, rounded to whole
    złoty. `lib/deposit.ts` (pure) counts it for the form's summary,
    `createBooking` and the hook of a booking added in the panel.
    - The trip's page says "30%"; the amount, "30% (2 097 zł)", comes in the
      form's summary, the emails and the contract (`depositLabel`). A trip that
      has started says neither the price, the extras (29.12.2026, Mateusz), the
      deposit nor the least participants: nobody
      can book it, and today's percent was not its own.
    - The booking keeps the amount AND the percent of the day. An amount the
      percent does not give (corrected by hand, or from before) is shown alone.
    - The percent is in `offerKey`: changed while a form was open, it is shown
      first, nothing booked.
    - The old amount on each trip is gone: from the code in 0.41.1, its two columns in
      0.41.2 (27.12.2026). ⚠️ A rollback from there goes to 0.41.1 at the furthest: the
      versions before read the columns, and every page with trips would come up empty.
    - Covered by `lib/deposit.test.ts` and `bookings.int.ts` ("deposit: …").
48. **A trip's difficulty** (29.12.2026, Agata's idea): `Trips.difficulty`, a step from 1
    to 5 or none (then nothing is said); its words are the global `difficulty-scale`,
    with texts to start from in the migration. Five fixed groups, not an array: a trip
    stores the number. `lib/difficulty.ts` (pure), `components/Difficulty.tsx`.
    - **Peaks, not stars**: stars read as a rating (Agata chose them, 29.12.2026). The
      symbol is `SYMBOL`, in one place.
    - On the cards and among a trip's facts, a finished one's too; not on "Za nami".
    - The legend under "i" is the browser's own `popover`: no script, Esc and a click
      beside it close it. ONE on a page, whichever "i" opened it, which is also its
      anchor. Never give it a `display`: closed, it would show. The CSS places it
      (`position-try`), centred where the browser cannot. Measured in Chromium from 320
      to 1920 px; no test sees the place, so after a change measure again.
    - Covered by `lib/difficulty.test.ts` and `trips.int.ts` ("the difficulty").
49. **The partners' logos** (30.12.2026, Agata's wish; how many, and whether a contract
    wants them on every page, she has yet to say — `pytania.md`): `partner-list`,
    `lib/partners.ts` (pure), `PartnerLogos` in `HomeSections.tsx`, between the gallery
    and the trust strip; an empty list shows nothing.
    - Every logo in its own colours on a WHITE tile: a JPG with a white ground showed as
      a box on the page's pale sky. A white logo cannot be seen there; the panel says so.
    - Every logo covers the same area (`logoSize`), so a long one is not tiny beside a
      round one.
    - `logo` is not `required` but checked by `validate`: a NOT NULL column made the file
      impossible to delete from Media. A deleted file takes its partner off the page.
    - Covered by `lib/partners.test.ts` and `home.int.ts` ("the partners' logos").

## Design tokens

**Agata's logo** (her new one, 27.12.2026): "ENJOY THE RIDE!" in a gradient from navy
to sky on white, with no tagline. **The same everywhere** — the header, the panel, the
contract, emails, the link preview — **but the footer**: there her white letters on
navy (`white.svg`), chosen 28.12.2026 after seeing both.
**It is not ours to change** (26.12.2026, Mateusz): the site serves HER files byte for
byte — `web/public/logo/gradient*` and `white.svg`, copies of `design/logo/`, listed in
`lib/brandAssets.ts` and compared by `brandAssets.test.ts`. No padding, crop, corners
or colour of ours; no faded or turned logo as a decoration. The link preview
(`gradient-link.png`, 1200 × 630) holds it whole on white, only made smaller, or
Facebook would cut it. A new drawing = new file names (rule 29: a week's cache);
`email.png` and `original-color.png` stay for the emails already sent.
**The site's colours are the logo's and white, nothing else** (Agata, 28.12.2026: the
old near-black navy of the texts was too dark for her): the ends of the gradient in the
file, navy `#2D388A` and sky `#00AEEF`, the point halfway, `#1773BD`, and tints of the
two with white. `contrast.test.ts` reads the logo and refuses any other token. Two told
apart on purpose: `danger` (errors) and `shade` (behind text on photos). Her pictures,
the flags and the contract's black print are not part of it.

The palette in ONE place, `@theme` in `app/(frontend)/globals.css`:
**navy = `ink` (text) and `accent` (action)**: buttons, links, focus, 10:1 on white;
**mid = `accent-mid`**: links in a text, small labels, hover; **sky = `sky`**: decoration
only. Sky with a quarter of white in it, `accent-light`, is the accent text and the
`btn-sky` button ON DARK. `muted`, `line`, `on-ink-muted` are navy with white; `bg`,
`surface`, `placeholder` sky with white. `shade` `#161616` darkens photos behind a text
and surrounds an enlarged photo: the navy would turn them blue. **Every pair is checked by
`lib/contrast.test.ts`**, which reads the `@theme` block — change a colour,
run `npm test`. Radii: 6 px photos and cards, 10 px form fields, full pills
for buttons and labels. Utilities: `eyebrow` (the small uppercase
label), `btn`, `btn-outline` (the second action beside `btn`, in the text's
colour), `btn-sky` (`btn` on a dark ground), `link-more`.

**One horizontal frame** — `PAGE_FRAME` (`components/pageFrame.ts`) — for
the header, the footer, the preview banner and every page: each page's `<h1>`
starts on the logo's line. A page narrows its TEXT (`max-w-3xl`, left
aligned), never its frame — a centred narrow column made the heading jump
sideways between menu items (18.12.2026, measured on 15 pages, both widths).
Long documents (the five documents from the panel, the policy among them) put
their **contents beside the text** on a wide screen (`toc` on `ContentPage`,
`lib/toc.ts`, `components/TableOfContents.tsx`; from 3 sections; hidden
below `lg`): the policy reads its own `Section` titles, a panel document its
H2 headings, which `RichText` gives their `id` (`headingIds`, matched by
the node object — `lib/richTextConverters.ts`, rendered through Payload in
its test). Ids drop the number, so adding a section does not break the
links below it.

Signature touches: a footer in the logo's navy (sky only as an
accent) that the page meets with rounded corners — after b-bike and
Boneshakers, the sites Agata likes; a sky footer under a hand-drawn wave
was tried and read as twee (18.12.2026); the home page's first screen on plain
navy until the photo covers it; the
heading's accent words in sky, with no underline (decided 19.12.2026) — Agata's
own field, three words at most (`lib/headingAccent.ts`, 24.12.2026: a whole blue
line is no accent; "the last two words" by code would cut "where the sun is");
every other page's `<h1>` in the logo's gradient (Agata, 28.12.2026; `.logo-gradient`,
across the longest line, so its end is the sky, pale on light, as in the logo; her
fallback: the title in the colour of the logo's "R", the line in its "E"'s) and
underlined by hand in the same gradient (`components/HandUnderlined.tsx`, 19.12.2026): ONE thin, slightly trembling
pen line, as thin as the logo's lines, going across and back two or three
times almost exactly over itself — the passes a pixel or two apart,
crossing, a tight reversal at each end (a round loop read as a separate
stroke end; passes far apart looked wide) — never lifted; the full length
of the heading's longest line, and every heading its own, from a generator
seeded with its text (`lib/handStroke.ts`). `HandLine` draws it in the
measured pixels after hydration, so the passes stay that close at any
width.

**The subpages' titles are in Twigs, the logo's own face** (28.12.2026: Agata saw it on
the pages, then bought it). ⚠️ **The file never goes into git, `public/` or the image**,
all public, and its licence forbids sharing it: it lies in the uploads volume,
`fonts/twigs.woff2` (locally `web/uploads/fonts/`), and `/title-font.woff2` serves it
(`lib/titleFont.ts`). `titleFont.test.ts` is red when git sees it.
- **No Polish letters in it but "ó"**: a title with any other stays WHOLE in Quicksand
  (`inTitleFace`, `lib/titleFace.ts`), so the FAQ's title is "FAQ" and
  "O nas" says "Hej, tu Agata" (Mateusz; a migration changed both in the panel, 28.12.2026).
- Without the file every title is in Quicksand at its usual size: the enlarging is in the
  `@font-face` (`size-adjust`), not on the heading.
- The subpages' titles are 44 px, on a phone 32 (Agata, 30.12.2026: "a little too large"
  at 56 and 38). A trip's name is smaller still ("far too large"): 36 px,
  on a phone 28, on its page and over its form. That page's section headings went down
  with it (32 and 24): they must stay below it.
- Only the titles over `HandUnderlined`; other headings, prices and the names on cards
  stay in Quicksand.

**The header** (Agata's remarks, 25–27.12.2026; `SiteHeader`, `HeaderNav`): a white
bar on every page, the home page too, with her logo on four fifths of its height. The
bar's height is one variable, `--header-height` (`globals.css`; 104 px, on a phone 88
or what its width allows — with a visitor's larger font the bar overflowed), and the
home page's first screen fills the rest of the window. The menu stands in
the middle whatever is beside it (a grid) and folds below `nav` (68rem),
measured with both icons in both languages.
- **"Zapisz się"** is in the bar at every width, in the logo's whole gradient, like the
  button to the form on a trip's page (`btn-gradient`, 28.12.2026, Mateusz; other buttons
  stay navy). It leads to "Wyjazdy", and on a
  trip's page straight to its form. A page of its own with bare rows of dates
  (`/zapisy`) was tried and dropped the same day (Mateusz): people choose with
  the photos and details in view. An address cannot tell a finished trip, a draft
  or a 404, so the PAGE says it (`data-bookable`) and `on-bookable:` picks one of
  the two links, with no script. It is gone on the list, where it would do
  nothing, and on a form, which a click would lose (`bookingTargets`,
  `lib/seo.ts`).
- **The tabs answer at once** (28.12.2026): `prefetch` also for the pages rendered on every
  request (the gallery, contact), and the clicked tab is marked until its page arrives.
- **Flags** instead of "English": files in `public/images/` (never emoji:
  Windows has no flags), the language's name for screen readers.
- **The icons and the flag stand halfway** between the menu's last word and "Zapisz
  się" (Agata, 30.12.2026), with one network or two: 60 or 39 px on each side at
  1366 px, 37 or 20 in the narrowest window with a menu. On the list, with no button, they are at the edge.
- **Instagram and Facebook** as small marks in a new tab (`SocialIcons`), on a
  phone in the open menu; an empty field in "Ustawienia serwisu" = no icon.
- Covered by `tests/integration/header.int.ts` and `lib/seo.test.ts`.

**The home page's first screen begins under the white header** (27.12.2026) and fills
the rest of the window. From 23.12.2026 the photo lay under the menu, with ink
behind it: a logo in a gradient cannot stand on a photo. Nothing sticks,
nothing shrinks on scroll (a photo that shrank was tried and dropped). On a phone all
of it fits what Safari leaves visible (some 550–760 px) — measure again at 320×568,
375×553, 393×659 and 440×763 before adding anything there. On the photo stand the
heading, one line and ONE button (25.12.2026): the next dates and "Dlaczego z nami?"
repeated the cards right below and the menu — Agata's remark, do not bring them back.
The ink is `shade`, a neutral grey: with the navy `ink` the whole photo turned blue.
**Behind the heading, the line and the button ONE
gradient rises from the photo's bottom** (`.hero-ground`, 26.12.2026), as wide as the
screen, so no edge shows, and faded out above the heading. Do not bring back a dark
patch behind the words (it showed as a box) or a halo around the letters (it looked
artificial) — Mateusz. How strong, the photo says (`groundFor`, `lib/heroInk.ts`, read
by `lib/photoGround.ts`): by the lightest
patch, as large as a few words, below the upper third of what the window shows (the
focal point counts), never under 64%: there the small text has its 4.5:1 even on the
white line of Agata's road. No photo that can be read = the full one, 80%. The sky
words, where they cross that line or the pale
verge, have only some 2:1 there (their other letters more than 3): 3:1 everywhere
would take 74% and make the photo dusk — a choice, not an oversight.
It must hold on ANY photo, because Agata uploads it: on a plain white one the small
text has at least 4.5:1, the heading 3:1 (large text). `contrast.test.ts` and
`heroInk.test.ts` guard the gradient; the whole was measured from the pixels, because a
test cannot see a photo — so after a change to the gradient or the text's place
measure again, on a white photo, in low and tall windows from 360 to 2560 px,
with a one-word heading and a three-line one. The focus ring is white there
(`--focus`).

**The mountain road** (23.12.2026): a thin line, like the logo's. Beside a
trip's programme it draws itself at the pace of scrolling with a dot — the
rider — at its head; the road ahead is barely there. The days stand OPEN and
each has as many hairpins as it climbs (one per 300 m). On the home page it
stands STILL (24.12.2026, `still` on `RoadLine`): the whole road at once,
pale, no rider. There it says nothing, and a line drawing itself at every
scroll took the eye off the photos and the dates. It comes in from the screen's
edge right under the photo (25.12.2026; until then it began as the rule above the
dates that stood there), runs beside the sections in the page's margin, goes over
to the other side in hairpins between
them and ends above the footer. The geometry is pure and tested
(`lib/road.ts`), `components/RoadLine.tsx` draws and moves it, `HomeRoad.tsx`
and `ProgrammeRoad.tsx` measure the page.
- **Never under a text**: at least 14 px (`CLEARANCE`) from every section's
  frame. A section says what it is with `data-road` (`dark`, `past`,
  `finish`): a NEW section on the home page needs `past`, or the road runs
  across it (`road.test.ts` is red then), and `ROAD_GAP` above it, the room
  for the hairpins.
- **It needs a margin of `LANE`** (80 px) beside the sections; in a narrower
  window it leaves the screen beside a section and comes back in the gap.
  Where the first gap grows for it is a breakpoint, 85.25rem: a media query
  counts the scrollbar (17 px on Windows), the page does not — at 1366 px the
  two disagreed and the hairpins were squeezed into a paper clip.
- **Lengths beside texts in rem** (`--road-column`): with a visitor's smaller
  font the road touched the programme's text.
- **A programme of any length** (24.12.2026): a day is a title or 3000 letters,
  as Agata likes. In a tall one the hairpins keep together, series of up to
  five, and calm bends fill the rest (`stretches`, `lib/road.ts`): spread over
  the whole day they were slants of 850 px on a phone. The rider's pace is
  counted again when only the window's height changes or something above the
  road grows — the dot rode on below the window's edge.
- **The scroll re-renders nothing**: it moves one dash offset and one
  `transform`, and the loop stops when the rider has caught up. Judge it on a
  production build with the photos already cached.
- Decoration only: `aria-hidden`, under no pointer, drawn whole and still with
  reduced motion, absent without JavaScript and in print. One seed (`SEED`)
  gives the same road every time; after a change to it or to the shapes look
  at the whole page at 390, 1366, 1440 and 1920 px.
- Tried beside it and not taken: the trip cards as portrait photos with the
  text on them — they stay as they were (23.12.2026).

**Press feedback** (19.12.2026, from abcwspinania): every link and button
sinks to 96% under the finger and springs back — ONE unlayered rule at the
end of `globals.css`, never `active:scale-*` on a component. A wide row with
its text at the left gets `origin-left` (phone menu, footer links, contents,
the header's logo); a card whose link is its stretched title gets
`press-card` (`TripCard`). While pressed, an unseen
layer keeps the full size, or a click near the edge was lost (28.12.2026). The rule beats Tailwind's `transition-*`,
`duration-*` and `ease-*` on clickables: change timings there.

**FAQ as cards** (20.12.2026, `components/pages/FaqPage.tsx`, `.faq-card` in
`globals.css`): a native `<details>` per question (answers in the HTML, no
script — rule 8), numbered, every card closed at the start (the first one
open was dropped, 21.12.2026), a "+" that turns into "×";
beside the heading a card in the logo's whole gradient (28.12.2026, Mateusz's choice
over a darker one: white on its sky end is only 2.5:1) leads to the contact form. `ContentPage` got an
optional `side` for it: two columns on a wide screen (the heading, intro and
card stay in view on the left), heading → list → card on a phone. The heading
is the SAME `<h1>` with `HandUnderlined` in every layout — it was tuned for
long and must not be redrawn. The answer opens smoothly only where `height:
auto` can be animated (`::details-content`, `interpolate-size`); elsewhere at
once. Covered by `tests/integration/faq.int.ts` (through the panel's preview —
the page is ISR). Known edge: a very long intro makes the sticky left column
taller than the screen — its card is then reached at the end of the list.

**"Dlaczego z nami?" as alternating rows** (20.12.2026, after Boneshakers'
page, `components/pages/WhyUsPage.tsx`): each reason a row, photo and text
taking turns on a wide screen — the sides counted over the rows WITH a photo,
so a reason without one never breaks the zigzag. Each row is a band across the
whole screen, light blue (`surface`) and white in turn (`.band` in
`globals.css`: a box-shadow paints it to the edges, `clip-path` cuts it to the
row — `100vw` would add the scrollbar's width and scroll the page sideways).
The photo is cropped to 4:3 around its focal point and SEATED on its band
(`.photo-lift`, 21.12.2026): a soft, wide shadow tinted with the logo's navy,
a hairline edge, 14 px corners — bare, it looked dropped onto the band. Tried
and dropped: a sky block behind it and an earlier shadow (20.12.2026), feathered
edges fading into the band (read as a blurred crop), photos alternating
landscape/portrait, a short navy line over each title, and bands meeting
on a gentle slant instead of straight (21.12.2026). The first one loads
with `priority`. The rows are compact (a taller version, 21.12.2026, left
empty fields around short texts), the text centred in its column, and the
intro's first paragraph is a larger lead line (`lead` on `ContentPage`).
The title as `<h2>` (a large outlined number over it was tried
and dropped, 20.12.2026), the description plain text:
a blank line = a paragraph, a line starting with "- " = a point with a sky dot
(`textBlocks`, `lib/pageContent.ts`) — no new field, no migration. The page
ends with a card to the trips, over an optional photo (`ctaPhoto`, chosen in
the panel) darkened with `shade` only where the text stands (`.photo-scrim`, a
radial gradient, and a text shadow on the heading and line — a flat 80% navy
hid the photo); without a photo it is plain navy. **No animation on this page** (decided
20.12.2026, Mateusz): a sideways glide with a zoom juddered and a fade-in read
as the photo going pale, then normal. Lesson from measuring it: judge motion
on a PRODUCTION build with the image cache warm — the dev server optimises
photos on demand while you scroll, and a Chrome trace there dropped 8 frames
in a row even for a plain fade. Covered by `tests/integration/whyUs.int.ts`
(through the preview; read the HTML only up to `</main>` — after it Next
repeats the whole tree in the page's data).

**Finished trips — "Za nami"** (24.12.2026, `components/PastTrips.tsx`): under
the trip list, a pale band of its own with posters — the name and the month ON the
photo, no price. The list above runs into the future, this one from the latest
trip back; in one list the order would look broken. From 3 finished trips
(fewer looked empty), 8 shown and 8 more at each click (`<details>` one inside
another, so no script). No page
numbers and no months on the list (Mateusz): a finished trip leaves it by
itself. The shade hangs on the TEXT (`.poster-ink`, guarded by
`contrast.test.ts`): it holds on a white photo and under a long name, which
makes the card taller. `data-band-end` on a page's last band gives its colour
to the footer's rounded edge (`under-band:`). An uneven mosaic was tried in a
mock-up; the even one was chosen.

**Reveal on scroll** (19.12.2026): an element with `data-reveal` fades in,
16 px up, once it comes on screen, ONCE; a row coming in together follows
one another (`components/ScrollReveal.tsx`, `lib/reveal.ts`, the rule at the
end of `globals.css`). Sparingly: the home page's sections, the trip list,
a trip's photos — never its programme (the road draws itself there),
documents, forms, the FAQ or the first screen. Nothing is hidden by the HTML:
the CSS hides only under
`<html class="reveal-ready">`, set by the script AFTER it has marked what
is already on screen — so the first screen never waits for JavaScript, and
without it everything shows (covered by `home.int.ts`). Reduced motion and
print show everything. Put `data-reveal` on the wrapping `li`, never on a
link, a button or a `press-card`: their transition rules would replace it.

Face (`[lang]/layout.tsx`, through `next/font` with `latin-ext`): **Quicksand for
everything** — headings, texts, menu, buttons, `eyebrow` (chosen by Agata from a
comparison, 29.12.2026; before it Archivo Expanded, Inter and JetBrains Mono) — but the
subpages' titles, in Twigs. Its boldest weight is 700. Headings (not prices) get
`overflow-wrap: anywhere`: one long word in a trip's title pushed a 390 px phone
sideways (measured 18.12.2026). The contract's PDF stays in Inter (rule 41), emails in
the mail program's own.

Screenshots for a look: headless Chrome's window is at least 500 px wide, so
`--window-size=390,…` renders at 500 and crops — use the DevTools protocol
(`Emulation.setDeviceMetricsOverride`) for a real phone width.

## Emails *(ABC — read `abcwspinania/.claude/rules/broadcasts-and-emails.md`)*

- **Sending goes through Brevo regardless of where the mailbox is.** A free
  Gmail cannot send from the site's domain, and Google Workspace is paid and
  limited for app sending (SMTP + app passwords). Brevo: free 300 emails a
  day, SPF + DKIM on the domain. The mailbox for READING (Agata's inbox) can be
  anywhere — SEOHOST, Workspace, even Gmail as `ADMIN_NOTIFY_EMAIL`.
  **Here: the owner's mailbox is outside the domain** — it is
  `ADMIN_NOTIFY_EMAIL`, and the address lives only in the server's `.env`
  (the repository is public). `EMAIL_FROM` is an address on
  `enjoy-the-ride.eu` with no mailbox behind it (e.g. `rezerwacje@`); replies
  reach the owner through `replyTo`.
- Own HTTP adapter (`lib/email/brevo.ts`): the official nodemailer adapter
  carried `high` advisories.
- Every recipient gets `contactPixelTrackingConsent: false` (tracking
  anonymised); it is in the technical note for Agata, who writes the policy.
- ⚠️ **Brevo adds its own `List-Unsubscribe` to transactional emails.** One
  click in Gmail puts the address on Brevo's blocklist and from then on every
  email to it is silently dropped — a contract, a deposit reminder. The adapter
  takes `serviceUnsubscribeUrl` = `/o-mailach/wypisz` (`payload.config.ts`):
  GET → 303 to the page explaining booking emails (`/o-mailach` ↔
  `/en/about-emails`, noindex), POST (Gmail's one click) → 200, unsubscribes
  nobody. An email in English sets its own `List-Unsubscribe` with
  `/en/o-mailach/wypisz`. Covered by `tests/integration/serviceEmails.int.ts`.
- Links in emails from `PUBLIC_URL`, never the request's Host header.
- **Every email to a participant sets `replyTo`** to Agata's mailbox
  (`ADMIN_NOTIFY_EMAIL`): `/o-mailach` tells people to cancel or change a
  booking by replying, and the sender address may have no mailbox behind it.
- No key = emails to the console (local, CI). The integration tests empty the
  key AND replace `sendEmail` with an in-memory outbox.
- A form that sends email needs a rate limit — nginx (`site_actions` zone)
  plus the application's own budget, because an action posted to `/admin`
  skips nginx's zone: **every server action that sends email calls
  `actionAllowed()` (`lib/actionLimit.ts`) first** and on false answers with
  the dictionary's `forms.tooManyAttempts`.
  Two budgets sit on top (audit, 22.12.2026): the newsletter form's own
  (`subscribeAllowed`, 3 per address) and ONE site-wide daily cap for mail a
  stranger can trigger without booking (`visitorMailAllowed`, 80 a day:
  newsletter confirmations, contact notices). Bookings are not under it. Over
  the cap a contact message is SAVED and only its email left out, with a note on
  the message: refusing would let a flood silence everyone. IPv6 visitors count
  by their /64 (`limitKey`, nginx `$rate_key`).
- **Only the participant's first and last name refuse web and e-mail addresses**
  (`NAMES_IN_EMAIL`, `lib/bookingForm.ts`): the name goes into an email to a
  typed address. Other fields reach Agata alone, and "Allegro.pl Sp. z o.o." is
  a company.

---

## Deliberate gaps *(ABC)*

- **No workflow guarding `VERSION` — bump by hand in every PR** that touches
  CI paths (`web/**`, `ci.yml`): last digit for fixes, middle for features.
  CI tags the image with it; two merges without a bump overwrite the tag.
  A PR touching only docs / `CLAUDE.md` does NOT bump.
- `version` in `web/package.json` is not synchronised and is not meant to be.
- **Deploy is manual** (`workflow_dispatch`) — a deployment is a decision.
- No second image with tools; no PR template.

## Process *(ABC)*

- **Actions pinned to a SHA** with the tag in a comment; a new action:
  `gh api repos/<owner>/<repo>/commits/<tag> --jq .sha`.
- **Token read-only** (`contents: read`); `packages: write` only in the
  `docker` job. Form inputs go through `env:`, never `${{ }}` inside `run:`.
- **Containers with `no-new-privileges`**.
- **Build Dockerfile / lock changes locally (arm64) before pushing — from a
  CLEAN CLONE** (`git clone --no-local . /tmp/x`), and judge the image by
  RUNNING it, not by `ls node_modules`. The working tree has what git does
  not: the first CI run on main failed on a `public/` directory that existed
  only locally (empty, so never committed) — 12.12.2026.
- **Image cleanup before `pull`**, by image ID, `KEEP=2`.
- **Deploy verifies the container's TAG**, then health, then the smoke test.
  ⚠️ The smoke test runs ON THE SERVER (over SSH, `curl --resolve` to the local
  nginx), not from the runner: Cloudflare's Bot Fight Mode (on since
  19.12.2026; free plan, cannot be skipped for chosen addresses) answers every
  GitHub runner with 403 — the first run after turning it on failed on a healthy
  site. It checks nginx, the certificate, the app and the database; it does not
  check the Cloudflare hop (look at the site from outside after a deploy). The
  same wall will meet Stripe's webhook (stage 5): plan for it then.
- **`nginx.conf` is mounted** — Deploy runs `nginx -t` and `nginx -s reload`,
  then looks for a new worker process. nginx refuses some changes on the fly
  (another key of a `limit_req` zone) and keeps the old rules without a word to
  the deploy (22.12.2026); then Deploy restarts nginx.
- Commits and PRs in English, squash merge, a branch per change.

## Local verification

```bash
docker compose up -d                  # database on 5437
cd web
cp .env.example .env                  # then: PAYLOAD_SECRET=$(openssl rand -hex 32)
npm ci
npm run migrate                       # schema from the migrations
npm run dev                           # site :3000 (PL), :3000/en, panel :3000/admin

npm run lint && npm run format:check && npx tsc --noEmit && npm test && npm run build
npm run audit
npm run test:integration              # with a server running (dev or standalone);
                                      # TEST_BASE_URL=http://localhost:3001 when another
                                      # project holds :3000 (next dev moves to 3001)
npm run generate:types && git diff --exit-code src/payload-types.ts

# nginx.conf (certs: any self-signed pair named origin.pem / origin.key)
sed 's|server app:3000;|server 127.0.0.1:3000;|' ../deploy/nginx.conf > /tmp/n.conf
docker run --rm -v /tmp/n.conf:/etc/nginx/conf.d/default.conf:ro \
  -v /path/to/certs:/etc/nginx/certs:ro nginx:1.31-alpine nginx -t

# Workflows
docker run --rm -v "$PWD/..:/repo" -w /repo rhysd/actionlint:latest -color
```

`tsc` without `.next` — CI type-checks before the build (`rm -rf .next`).

---

## Production setup (done 17–19.12.2026)

Live since 19.12.2026. What was done — and the steps below, for a rebuild
from scratch:

- GitHub: every secret below set; the variable `SITE_URL` only — no
  `SMOKE_URL` (the site went live on its own domain). GHCR package public
  (anonymous pull checked 17.12.2026). Squash merge on, merge commits off
  (rebase merge is still allowed — checked 22.12.2026); branches deleted
  after merge; Dependabot alerts and security updates on.
- Server: Oracle Ampere A1, Frankfurt; SSH alias `enjoytheride`.
- Cloudflare: zone active, SSL Full (strict), Bot Fight Mode on
  (19.12.2026 — hence the smoke test on the server); Email Routing
  `kontakt@` → the owner's mailbox (19.12.2026, checked 20.12.2026).
- Brevo: domain authenticated, sender `rezerwacje@`, anonymous tracking on,
  a Restricted API key (transactional email only) — 18.12.2026.
- Backups: healthchecks.io check "enjoytheride backup"; first restore drill
  19.12.2026 (`deploy/RESTORE.md`, section 5 table) — then once a quarter.
- Origin: nginx closes requests for any host but ours (`default_server`
  blocks, 444 — 22.12.2026); Cloudflare's ranges compared every Monday
  (`.github/workflows/cloudflare-ips.yml`).

**GitHub repository**

- Secrets: `DEPLOY_HOST`, `DEPLOY_USER`, `DEPLOY_SSH_KEY`, `DEPLOY_PATH`
  (e.g. `/home/ubuntu/enjoytheride`), `GHCR_OWNER` (lowercase owner),
  `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `PAYLOAD_SECRET` — the
  same values as in the server's `deploy/.env`.
- Variables: `SITE_URL` (target domain, baked into the image); `SMOKE_URL`
  only while a site runs on a temporary address (not needed here).
- Settings → Code security: **Dependabot alerts** and **Dependabot security
  updates** ON (security patches outside the Monday schedule).
- Squash merge only; merge commits off.
- **The server pulls the image WITHOUT a token** — the GHCR package must be
  public, or the server needs `docker login ghcr.io` with a read-only token
  (and the deploy notes must say so).

**Server (Oracle, Ubuntu 24.04, Ampere A1)**

- **`deploy/cloud-init.yaml` pasted at creation** (advanced options →
  Management): Docker + compose plugin from Docker's repository, `ubuntu` in
  the `docker` group, `/home/ubuntu/enjoytheride/certs`. Both public keys
  (`enjoytheride_admin.pub`, `enjoytheride_deploy.pub`) go in the console's
  SSH keys field. Passwordless `sudo` (Deploy calls `sudo -n`) is the cloud
  image's default.
- Oracle Security List: 80 and 443 open (22 for SSH). Ubuntu's own iptables
  need NO change: Docker's ports go through NAT/FORWARD, where Docker's
  chains come first (checked in mocny-grzbiet).
- `$DEPLOY_PATH/.env` from `deploy/.env.example`; `$DEPLOY_PATH/certs/` with
  `origin.pem` + `origin.key` (Cloudflare Origin Certificate) **before** the
  first Deploy.
- Backups: `deploy/RESTORE.md`, section 0 (rclone + encrypted Drive,
  healthchecks.io), then a restore drill (section 5). The Drive is the
  abcwspinania backup account (own folder `enjoytheride-kopie`, own
  encryption passwords); the `gdrive` connection is copied from the
  abcwspinania server, as in mocny-grzbiet — one Google grant for all three.

**Domain and email**

- `enjoy-the-ride.eu` at SEOHOST → nameservers to Cloudflare (proxied A
  record to the server, SSL mode **Full (strict)**). The domain is in
  `deploy/nginx.conf`; `SITE_URL=https://enjoy-the-ride.eu` in GitHub —
  set BEFORE the image that gets deployed is built (it is baked in).
- No mailbox on the domain (the owner's mailbox is elsewhere), so SEOHOST's MX/SPF
  records need not be carried over. Mail to the domain comes through
  **Cloudflare Email Routing** (decided 19.12.2026): `kontakt@` — the
  contact notices' sender, which people will write to — forwarded to the
  owner's mailbox (a verified destination: she clicks Cloudflare's link).
  It adds the MX records and an SPF TXT; with Brevo the root keeps ONE SPF
  record: `v=spf1 include:_spf.mx.cloudflare.net include:spf.brevo.com ~all`.
  The technical note for Agata names Cloudflare as forwarding these emails.
- Brevo: authenticate the domain (SPF + DKIM + DMARC records), turn on
  "Anonymous email tracking", create an API key → `BREVO_API_KEY`.

**Development database port**: 5437 — add this project to the port registry
in `abcwspinania/CLAUDE.md` when that repo is next edited.
