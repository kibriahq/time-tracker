# Time Tracker

A time-tracking web app built with Next.js (App Router), Prisma, and PostgreSQL. Track time in three categories — **productive**, **personal**, and **waste** — and see today's usage by hour.

![status](https://img.shields.io/badge/status-active-blue)

## Features

- **Single active event at a time.** Pressing a button starts a new event and automatically stops the previous one. Pressing the same button again resumes the current event (returns the ongoing event unchanged).
- **Today's usage by hour.** A stacked bar chart of productive / personal / waste time for the current day, in minutes per hour (0–60 min scale).
- **Time left in day.** Live countdown to 23:59:59 in `Asia/Dhaka`.
- **History and Reports pages** are stubbed (`Coming soon`).
- **Serverless-friendly** setup: all logic runs in route handlers; no client-side server.

## Tech stack

| Tool | Purpose |
| --- | --- |
| Next.js 16 (App Router, React 19) | UI and API route handlers |
| TypeScript | Typing |
| Prisma 7 (`@prisma/adapter-pg`) | ORM / database access |
| PostgreSQL (Neon-compatible connection string) | Data storage |
| Tailwind CSS 4 | Styling |
| Recharts 3 | Bar charts |
| date-fns / date-fns-tz | Date handling in `Asia/Dhaka` |

## Requirements

- Node.js 20+ (Node 22 LTS recommended)
- A PostgreSQL database (local or hosted, e.g. Neon)
- `npm` (or `pnpm` / `yarn` / `bun`)

> Note: the project uses `pnpm-lock.yaml`. If you use another package manager, remove the lockfile first or commit whichever you choose.

## Getting Started

```bash
# 1. Install dependencies
npm install

# 2. Configure the database connection (see .env.example)
cp .env.example .env
# then edit .env and set DATABASE_URL

# 3. Generate the Prisma client and create the schema
npx prisma generate
npx prisma migrate deploy

# 4. Start the dev server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Other scripts:

```bash
npm run build   # prisma generate && next build
npm run start   # next start
npm run lint    # eslint
```

### Environment variables

Copy `.env.example` to `.env` and fill in values:

| Variable | Required | Description |
| --- | --- | --- |
| `DATABASE_URL` | Yes | PostgreSQL connection string, e.g. `postgresql://user:password@host:5432/dbname?sslmode=require` |

`.env` is git-ignored. Use `.env.example` as the template. There are no other runtime env vars in this version; the timezone (`Asia/Dhaka`) is hardcoded in the API routes.

## Project structure

```
app/
  page.tsx                 # Home: active event timer, buttons, hourly chart
  history/page.tsx         # History page (stub)
  reports/page.tsx         # Reports page (stub)
  api/
    events/route.ts        # POST create/switch event, GET latest state
    events/active/route.ts # GET active event
    hourly/route.ts        # GET today's per-hour breakdown
lib/
  prisma.ts                # PrismaClient singleton (PrismaPg adapter)
prisma/
  schema.prisma            # Event model + EventType enum
  migrations/              # SQL migrations
```

## Data model

`Event` (table `events`):

| Column | Type | Notes |
| --- | --- | --- |
| `id` | bigint (autoincrement) | Primary key; returned to clients as a **string** (JSON-safe) |
| `type` | `EventType` enum | `productive` \| `personal` \| `waste` |
| `started_at` | timestamptz | UTC instant when the event started |
| `ended_at` | timestamptz, nullable | `NULL` while the event is active |
| `event_date` | date | Calendar date in `Asia/Dhaka` when the event started |

## API

Base URL: `http://localhost:3000/api`

All responses are JSON. Times are ISO 8601 strings (UTC, e.g. `2026-12-25T10:15:00.000Z`). On error the response is `{ "error": "<message>" }`.

### Common event object

```json
{
  "id": "1",
  "type": "productive",
  "started_at": "2026-12-25T10:15:00.000Z",
  "ended_at": null,
  "event_date": "2026-12-25"
}
```

### `GET /api/events`

Returns the most recent event in the table (ordered by `started_at DESC`, most recent wins), regardless of whether it is still active. To get only the running event, use `/api/events/active`.

- **Query params:** none
- **Response `200`:** an event object, or `null` when no event exists

```json
{ "id": "1", "type": "productive", "started_at": "2026-12-25T10:15:00.000Z", "ended_at": null, "event_date": "2026-12-25" }
```

> Returns the latest row by `started_at`, which is normally the active event but can be a closed event if the latest was closed without a new one. Use `/api/events/active` for the currently running event.

### `POST /api/events`

Starts a new event or resumes/keeps the current one. Behavior:

1. Reads `type` from the JSON body. It must be one of `productive`, `personal`, `waste`.
2. If an event with `ended_at IS NULL` already exists:
   - If its `type` equals the requested type, returns that ongoing event unchanged (status `200`).
   - Otherwise, closes it by setting `ended_at = now`, then creates the new event starting at `now`.
3. Creates the new event with `started_at = now` and `event_date = today in Asia/Dhaka`.

- **Request body**

```json
{ "type": "productive" }
```

| Field | Type | Required | Description |
| --- | --- | --- | --- |
| `type` | string | Yes | One of `productive`, `personal`, `waste` |

- **Responses**

| Status | Body / Meaning |
| --- | --- |
| `200` | The active/new event object (or the ongoing one when the same type is pressed again) |
| `400` | `{ "error": "Invalid JSON body" }` when the body is not valid JSON |
| `400` | `{ "error": "Invalid type: must be one of productive, personal, waste" }` when `type` is missing, empty, or invalid |

**Example**

```bash
curl -X POST http://localhost:3000/api/events \
  -H "Content-Type: application/json" \
  -d '{"type":"productive"}'
```

```json
{ "id": "2", "type": "productive", "started_at": "2026-12-25T10:20:00.000Z", "ended_at": null, "event_date": "2026-12-25" }
```

### `GET /api/events/active`

Returns the currently running event (the event with `ended_at IS NULL`, most recently started), or `null` if none.

- **Query params:** none
- **Response `200`:** an event object, or `null`

```json
{ "id": "2", "type": "productive", "started_at": "2026-12-25T10:20:00.000Z", "ended_at": null, "event_date": "2026-12-25" }
```

### `GET /api/hourly`

Returns today's time usage per hour as an array of 24 objects (one per hour, `hour` `0`–`23` in `Asia/Dhaka`).

- **Query params:** none (always the current day)
- **Response `200`:** array of 24 entries

Each entry:

| Field | Type | Description |
| --- | --- | --- |
| `hour` | number | Hour of day, `0`–`23` |
| `date` | string | Localized timestamp for the start of that hour (e.g. `12/25/2026, 10:00:00 AM`) |
| `productive` | number | Minutes in this hour |
| `personal` | number | Minutes in this hour |
| `waste` | number | Minutes in this hour |

The values cover only the current day (events started before midnight that are still running count from the start of today; events ending after now are truncated at `now`).

**Example**

```json
[
  { "hour": 0, "date": "12/25/2026, 12:00:00 AM", "productive": 0, "personal": 0, "waste": 0 },
  { "hour": 10, "date": "12/25/2026, 10:00:00 AM", "productive": 42.5, "personal": 0, "waste": 0 }
]
```

### Error summary

| Endpoint | Status | Cause |
| --- | --- | --- |
| `POST /api/events` | `400` | Malformed JSON |
| `POST /api/events` | `400` | Missing/invalid `type` |
| All | `200` (or `null`) | Normal responses. The routes do not define explicit 404/500 handling; errors surface as non-2xx with a JSON body. |

## Usage with the UI

The home page (`/`) calls:

- `GET /api/events/active` on load and every 60s (plus after each action)
- `GET /api/hourly` on load and every 60s
- `POST /api/events` with `{ "type": "..." }` when a button is pressed

`test-api.ps1` is a PowerShell smoke test that exercises create/active/switch behavior; it assumes the dev server is running on port 3000.

## Database setup

```bash
npx prisma migrate dev --name init   # create + apply migrations (local dev)
npx prisma migrate deploy           # apply existing migrations (CI/production)
npx prisma generate                 # regenerate the client
```

The initial migration creates the `events` table and the `EventType` enum. The app expects `DATABASE_URL` to be reachable at runtime.

## Deployment

- Deploy to Vercel (or any Node host). Set `DATABASE_URL` in the host's environment variables.
- Run `prisma generate` during build (`npm run build` already does) and `prisma migrate deploy` at release time.
- There is no authentication in this version.

## Roadmap / not yet implemented

- History page: per-day event listing and bar graph
- Reports page: daily / weekly / monthly reports with charts
- Authentication
- Closing events that span multiple days (currently the previous event is simply closed at `now`)
- API rate limiting, auth, and input size limits