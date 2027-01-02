<div align="center">

<img src="web/public/logo/gradient.svg" alt="Enjoy the Ride" width="280">

<br><br>

**The digital home of a small cycling-trip company: camps and journeys across Europe, and the person who plans every kilometre.**

Mountain passes at sunrise, coastal roads at golden hour, a group that starts
as strangers and ends at one long dinner table. This is where those trips are
shown, chosen and booked.

Polish & English · bookings without an account · run from one panel

</div>

---

> **Status: built, not deployed yet.** The site, bookings, the contact form, the
> newsletter and the panel all work; the production server is the next step.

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

- **Trips described properly.** Dates, the price in złoty and the deposit as a
  percent of it, the least number of participants, distance and climbing, a
  day-by-day programme, the route and photos, all edited by the organiser in
  the panel. Only published trips
  appear on the site, and a trip stays listed until its last day, counted in
  Polish time.
- **Two languages, honestly.** Polish lives at the root and English under
  `/en`, each page with its own address in both. When an English text is
  missing, the page shows that it is missing; it never quietly falls back to
  Polish.
- **Booking without an account.** A form per person, adults only. Places are
  counted under a lock, so five people booking at once never get the last
  seat together; when a trip is full the booking goes to a waiting list, and
  the organiser is told when a place comes back. The rider gets a
  confirmation in their language, the organiser a notice; "deposit received",
  statuses and an Excel export live in the panel. Bots are stopped by a hidden
  field and a signed timestamp: no third-party script, no cookie.
- **Extras with a price.** A bike, a jersey, a single room: one list in the
  panel, picked per trip, in both languages. The rider ticks them while
  booking and sees the total at once; the server counts it again, and a price
  changed in the meantime is shown before anything is booked.
- **A contact form.** Questions land in the panel with a status, and in the
  organiser's inbox with a reply that goes straight to the person who wrote.
  A trip page's "Ask about this trip" opens the form with the trip chosen.
  Messages are deleted after twelve months.
- **Newsletter and messages to participants.** A sign-up with a confirmation
  by button (a mail scanner opening a link cannot subscribe anyone), a real
  one-click unsubscribe, and a "Wysyłki" section in the panel for messages to
  the people booked on a trip. The recipient list is fixed when the message is
  sent, and the queue pauses by itself at the email provider's daily limit.
- **Documents that prove what was shown.** The terms of participation, the
  financial guarantee, the Standard Information Form and the terms of service
  are written in the panel and every version is kept. A booking confirms the
  terms and the form and stores which version, so what a rider was told can be
  shown a year later.
- **Privacy built in.** A privacy policy in both languages; personal data of
  old bookings is anonymised automatically, and no cookie banner is needed
  because the site sets no cookies that require consent: no trackers, no
  embedded players or feeds.
- **A contract PDF from the booking.** Generated from the booking with the
  organiser's signature; a working draft until her template is in.
- **Pages the organiser writes herself.** The home page, "Why ride with us?",
  FAQ, About us, Gallery (a photo opens enlarged, by its own address) and
  Contact are edited in the panel, in both languages, with drafts and a
  preview. A page with nothing written yet says so and stays out of search
  results.
- **The organiser's details where the law wants them.** Company name, address,
  NIP and REGON are kept in the panel, checked against their checksums, and
  shown where they belong.
- **Emails that cannot be switched off by accident.** A one-click "unsubscribe"
  in Gmail would otherwise silence booking emails for good, so it leads to a
  page explaining why those emails come at all.
- **A panel that looks after itself.** Every change of a panel account's
  password or address is reported to its owner.

## What's coming

| Stage | What |
|-------|------|
| **Going live** | The production server and the first deploy. |
| **A fuller booking form** | Separate name fields, a split address, an emergency contact, invoice details, and a catalogue of add-ons the organiser switches on per trip (bike hire, a single room, a T-shirt), each changing the price. |
| **Contracts** | The organiser's own template, an English copy, and sending the PDF as an attachment. |
| **The privacy policy in the panel** | Written and published by the organiser herself, with every version kept. |
| **Payments** *(later)* | Paying the deposit online, the booking's status set by the payment provider's confirmation. Nothing in the data model blocks it. |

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

## Server logs

Every container logs to the host's journald, so logs survive a deploy. The size and age limits are set **once on the server** (not in compose), and again on any new machine:

```bash
sudo mkdir -p /etc/systemd/journald.conf.d
printf '[Journal]\nStorage=persistent\nSystemMaxUse=500M\nMaxRetentionSec=30day\nMaxFileSec=1day\n' | sudo tee /etc/systemd/journald.conf.d/app-logs.conf
sudo systemctl restart systemd-journald
journalctl --disk-usage
```

Errors from the last two days, including before a deploy:

```bash
sudo journalctl CONTAINER_NAME=enjoytheride-app-prod --since "2 days ago" | grep -i -A 20 error
```

The limit covers the server's whole journal, not only the app. Ubuntu may keep a second copy in `/var/log/syslog` (rsyslog), rotated by `/etc/logrotate.d/rsyslog`.
