# Enjoy the Ride

Website and booking system for cycling camps and trips across Europe —
Polish and English.

- **Site** in two languages (Polish at `/`, English at `/en`)
- **Panel** at `/admin` (Payload) — trips, bookings, settings
- **Bookings without an account**, email notifications, contracts as PDF

Stack: Next.js 16 + Payload 3 (one application), PostgreSQL 18, Docker on
Oracle Cloud (arm64) behind Cloudflare. Rules, decisions and the stage plan:
[`CLAUDE.md`](CLAUDE.md). Backups and recovery: [`deploy/RESTORE.md`](deploy/RESTORE.md).

## Running locally

```bash
docker compose up -d          # PostgreSQL on 127.0.0.1:5437
cd web
cp .env.example .env          # set PAYLOAD_SECRET: openssl rand -hex 32
npm ci
npm run migrate
npm run dev                   # http://localhost:3000, panel at /admin
```

Requires Node ≥ 26.13.1 (`.nvmrc`) and Docker.
