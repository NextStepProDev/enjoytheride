<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="web/public/logo/logo-white.svg">
  <img src="design/logo/derived/logo-navy-full.svg" alt="Enjoy the Ride — wyjazdy rowerowe" width="280">
</picture>

<br><br>

**The digital home of a small cycling-trip company: camps and journeys across Europe, and the person who plans every kilometre.**

Mountain passes at sunrise, coastal roads at golden hour, a group that starts
as strangers and ends at one long dinner table. This is where those trips are
shown, chosen and booked.

Polish & English · bookings without an account · run from one panel

</div>

---

> **Status: in development.** The foundations and the trip pages in the design's
> look are in place; the home page and the booking form are next. Not deployed yet.

## What this is

Enjoy the Ride organises cycling camps and trips across Europe. This repository
is its new online home: a place where a rider can see where the next trip goes,
how hard the days are, what it costs and what is included, and then sign up
in a few minutes, without creating an account or writing an email.

It is also the organiser's workshop. The offer, the bookings, the deposits and
the contracts live in **one application**: the site visitors see and the panel
that runs it are the same thing, so there is nothing to copy between systems
and nothing to keep in sync by hand.

## Who it's for

| Audience | What they get |
|----------|---------------|
| **A rider choosing a trip** | The route, the daily distances and climbing, the programme, the price and the deposit, all in one place and in their language. |
| **A rider who has booked** | A confirmation straight away, emails that always reach a real person when answered, and a contract without printing or scanning. |
| **The organiser** | One panel for the offer and every booking: who signed up, who paid the deposit, which contract went out. |
| **Riders from abroad** | The whole site in English, with every page and every email in their language. |

## What it does today

- **Trips described properly.** Dates, price and deposit in złoty, the number
  of places, distance and climbing, a day-by-day programme, the route and
  photos, all edited by the organiser in the panel. Only published trips
  appear on the site, and a trip stays listed until its last day, counted in
  Polish time.
- **Two languages, honestly.** Polish lives at the root and English under
  `/en`, each page with its own address in both. When an English text is
  missing, the page shows that it is missing; it never quietly falls back to
  Polish.
- **The organiser's details where the law wants them.** Company name, address,
  NIP and REGON are kept in the panel, checked against their checksums, and
  shown on every page. Later the contracts and the privacy policy will read
  them from the same place.
- **A list of trips and a page for each.** Upcoming trips on `/wyjazdy`, each
  with its dates, price per person, deposit, places, distance and climbing,
  the day-by-day programme, the route and photos. A past trip keeps its page
  and says it took place; a trip not yet translated simply has no English page.
- **Pages the organiser writes herself.** "Why ride with us?", FAQ, About us,
  Gallery, Contact and the terms documents are edited in the panel, in both
  languages. A page with nothing written yet says so and stays out of search
  results; earlier versions of the terms are kept.
- **No cookie banner.** The site sets no cookies that need consent: no
  trackers, no embedded players or feeds.
- **Emails that cannot be switched off by accident.** A one-click "unsubscribe"
  in Gmail would otherwise silence booking emails for good, so it leads to a
  page explaining why those emails come at all.
- **A panel that looks after itself.** Every change of a panel account's
  password or address is reported to its owner.

## What's coming

| Stage | What |
|-------|------|
| **The offer** | The home page with the drone video, and the accent colour from the logo. |
| **Bookings** | A public form, confirmation emails in the rider's language, booking statuses and "deposit received" in the panel, export. |
| **Contracts** | A PDF contract generated from the booking, signed and sent by email. |
| **Privacy** | A privacy policy in both languages, and bookings removed when they are no longer needed. |
| **Payments** *(maybe)* | Paying the deposit online. |

## Under the hood

One application, one process, one container.

- **Next.js** with TypeScript and Tailwind for the site.
- **Payload CMS** inside the same app, for the panel and the API.
- **PostgreSQL** for everything stored.
- **Brevo** for email.
- **Docker** on an ARM server, behind **Cloudflare**, deployed from GitHub
  Actions with encrypted off-site backups.

The rules behind the code, the decisions and the stage plan are in
[`CLAUDE.md`](CLAUDE.md). Backups and recovery are described in
[`deploy/RESTORE.md`](deploy/RESTORE.md).

## Running locally

```bash
docker compose up -d          # PostgreSQL on 127.0.0.1:5437
cd web
cp .env.example .env          # set PAYLOAD_SECRET: openssl rand -hex 32
npm ci
npm run migrate
npm run dev                   # http://localhost:3000, panel at /admin
```

You need Node ≥ 26.13.1 (`.nvmrc`) and Docker.

---

<div align="center">

*Built for the joy of the ride.*

</div>
