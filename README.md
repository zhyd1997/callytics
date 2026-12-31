![Callytics Logo](./public/logo/callytics-logo-wordmark-dark.png#gh-dark-mode-only)
![Callytics Logo](./public/logo/callytics-logo-wordmark-light.png#gh-light-mode-only)

# Callytics ✨

Lightweight analytics for Cal.com workspaces. Callytics gives teams instant visibility into meetings, event types, and booking trends without maintaining a bespoke reporting stack. 📊

## Features 💡
- OAuth 2.0 flow for Cal.com accounts with stateful callback handling 🔐
- Postgres-backed waitlist capture powered by Prisma Accelerate, currently unused by the landing UI 📨
- Interactive landing hero styled to mirror Cal.com's product aesthetic and OAuth CTA ⚡️
- Weekly analytics, event type filters, and a daily agenda in your Cal.com time zone 📈
- Turbopack-enabled Next.js 16 app router with Tailwind CSS v4 styling ⚡️

## Tech Stack 🛠️
- Next.js 16 (App Router, React 19, Turbopack)
- Tailwind CSS v4 with custom design tokens
- Prisma ORM + Accelerate extension targeting PostgreSQL
- Vercel Analytics snippet for production telemetry 📈

## Prerequisites ✅
- Node.js 18.18 or newer (Next.js 16 requirement)
- pnpm 8.x or newer
- PostgreSQL database for the waitlist table 🐘
- Cal.com OAuth client credentials for the token exchange flow 🔑

## Quick Start 🚀
1. Install dependencies: `pnpm install`
2. Duplicate `.env.example` (or create `.env.local`) and set the required variables listed below
3. Run database migrations: `pnpm prisma migrate dev`
4. Start the dev server: `pnpm dev` and visit [http://localhost:3000](http://localhost:3000) 🎯

The `preinstall` script generates an engine-free Prisma client for Accelerate. For a direct PostgreSQL URL, run `pnpm exec prisma generate` after installation to include the query engine. This does not run migrations. Turbopack handles hot reloading during development.

### Environment Variables 🌱
| Variable | Required | Description | Default |
| --- | --- | --- | --- |
| `DATABASE_URL` | Yes | PostgreSQL connection string used by Prisma | – |
| `CAL_COM_CLIENT_ID` | Yes | OAuth client ID from your Cal.com developer app | – |
| `CAL_COM_CLIENT_SECRET` | Yes | OAuth client secret from Cal.com | – |
| `CAL_OAUTH_REDIRECT_URI` | Optional | Explicit redirect URI to override the auto-detected callback | `http://localhost:3000/api/cal/oauth/callback` |
| `CAL_OAUTH_TOKEN_ENDPOINT` | Optional | Alternate Cal.com token endpoint (sandbox/self-hosted) | `https://app.cal.com/api/auth/oauth/token` |
| `LOG_LEVEL` | Optional | Server log verbosity: `debug`, `info`, `warn` or `error` | `info` |

Set `NEXT_PUBLIC_APP_URL`, `BETTER_AUTH_URL` and `BETTER_AUTH_SECRET` as shown in `.env.example`.

### Cal.com OAuth Setup 🤝
- Register a **Confidential OAuth App** inside the Cal.com developer portal.
- Configure the redirect URI to `http://localhost:3000/api/cal/oauth/callback` (or your deployed domain).
- Copy the client ID and secret into your `.env.local`.
- Better Auth handles state and stores tokens on the server. The callback forwards to `/api/auth/oauth2/callback/calcom`.
- Follow [Cal.com’s legacy migration order](https://cal.com/docs/api-reference/v2/oauth). The authorization request includes `BOOKING_READ PROFILE_READ EVENT_TYPE_READ INSIGHTS_READ SCHEDULE_READ`. Verify the redirect, token grants, profile and bookings with a real account **before** the owner enables those scopes in client settings. Keep the legacy token and refresh endpoints together. The newer v2 refresh request uses a different body.

#### Automatic Token Refresh 🔄
Callytics automatically refreshes expired Cal.com access tokens:
- When server loaders request an access token, the system checks if it's expired or within 5 minutes of expiry
- If expired, it automatically calls Cal.com's refresh token endpoint (`POST https://app.cal.com/api/auth/oauth/refreshToken`)
- The database is updated with new tokens transparently
- No manual intervention required - your API calls just work!

The refresh logic is implemented in `lib/auth/refresh-token.ts` and integrated into the dashboard loader via `getValidAccessToken(userId)`.

### Weekly overview

- Open `/dashboard` after sign-in. The profile sets the time zone, week start and clock. Invalid preferences fall back to UTC, Monday and 24-hour time. The calendar opens day navigation on phones. The week and day are independent URL parameters in YYYY-MM-DD format.
- `/demo` uses a fixed example with the prior week selected. Meetings searches the selected week. Insights opens the redesigned analytics workspace with deterministic fixtures.
- Overview requests [cursor pages](https://cal.com/docs/api-reference/v2/bookings/get-all-bookings) with version `2026-05-01`, 50 bookings at a time. An incomplete traversal or more than 100 pages per range fails the load. No cross-user caching or partial totals.
- Meetings count by local start, including future accepted bookings. Self bookings and superseded records are excluded. Durations are scheduled minutes. An ended booking does not establish attendance.
- The upstream query starts one second early and extends the end by two local calendar days because `beforeEnd` tests the end time. Very long bookings ending at or after this padded boundary may be missed. The loader applies exact half-open start boundaries locally.
- Run `node --require ./lib/logger/test-preload.cjs --import tsx --test lib/auth/cal-provider.test.ts lib/dto/overview.test.ts lib/insights/insights.test.ts lib/insights/contracts.test.ts modules/landing/calendar.test.ts lib/logger/logger.test.ts lib/auth/refresh-token.test.ts lib/dal/overview.errors.test.ts app/api/cal/bookings/route.test.ts` for offline checks and `pnpm exec next build` for a build without migrations.

### Insights

- Open `/dashboard?view=insights`. Tabs are `trends` (default), `patterns` and `time-zones`. Date range, event type, grain, metric, reference hours and comparison meeting stay in the query string.
- Default range is the last 30 local days in the profile time zone. UI dates are inclusive; loaders use half-open midnight bounds. Last month compares with the previous calendar month. Other ranges compare with the immediately preceding period of equal length.
- The local fallback walks every cursor page of `GET /v2/bookings` (`cal-api-version: 2026-05-01`) for the selected range. Created counts use `createdAt`. Completed counts accepted, non-superseded meetings whose start falls in range and whose end is already past. Rescheduled counts replacement bookings (`rescheduledFromUid`). Cancelled counts cancelled bookings by `updatedAt` when present, excluding originals that were replaced by a reschedule.
- Time patterns and attendee time zones use eligible confirmed meetings grouped by scheduled start. Self bookings and superseded records are excluded. Durations are scheduled minutes, not verified attendance.
- Guest time zones come from each attendee. Missing or invalid IANA zones are excluded from the denominator and never replaced with the host zone. A meeting with several guests creates several guest-booking observations.
- Unfiltered trends request user-scoped KPI stats and one daily event-trends series spanning both periods. Created uses those official totals only when every day is present, distinct and matches the current KPI count. Completed stays counted by local start, and cancelled stays counted by update time, from booking pages. Booking pages also provide the event ranking and may exclude self bookings included by Cal.com. Filtered views, inconsistent results and unavailable endpoints use booking-derived trends throughout.
- Time patterns uses Cal.com daily average durations when available for all booked dates. Period and weekly averages use individual meetings. Schedule utilization is the union of booked intervals inside the account’s default working hours divided by the union of those hours. Date overrides replace weekly rules. A selected event type narrows the numerator only. This measures the configured schedule, not free slots or historical schedule changes. A two-day buffer on both ends can miss unusually long bookings.
- Recent meetings requests one detail on open, checks that the current Cal.com user hosts that occurrence and exposes only times, status and guest count. Demo uses fixtures. Schedule lookup uses the profile default ID or the default from the list when no ID is present.
- OAuth clients with explicit scopes must allow all five requested read scopes before rollout. Reconnect existing accounts to obtain grants. Optional endpoint failures leave the local analytics available. Missing event types fall back to booking labels, and missing schedules show an unavailable state. The legacy offset proxy remains separate. See [.agent/cal-com-openapi-spec.yaml](.agent/cal-com-openapi-spec.yaml) for the nine operations.

### Logging and error handling

- Server code writes structured logs through `lib/logger/server.ts`. Production emits one JSON object per line to stdout or stderr; local development uses a compact readable line.
- Set `LOG_LEVEL` to `debug`, `info`, `warn` or `error`. The default is `info`. Successful Cal.com pagination stays at `debug` so the default level stays quiet unless a request fails.
- Events use dotted names such as `auth.token.refresh.succeeded`, `cal.api.pagination.completed` and `dashboard.load.failed`.
- Data access throws typed errors with stable codes. Authentication records token lifecycle events. Dashboard loaders and API routes report terminal failures once and return safe client messages.
- A dashboard load or `/api/cal/bookings` request generates a local `requestId` and reuses it for related server work. Incoming client identifiers are not trusted.
- Never log access tokens, refresh tokens, cookies, authorization headers, emails, booking payloads or raw upstream bodies.
- On Vercel, open the project **Logs** view and filter by `event`, `code` or `requestId`.

### Database & Prisma 🗄️
- Prisma schema lives in `prisma/schema.prisma` and generates the client under `app/generated/prisma`.
- Migrations are stored in `prisma/migrations`. Apply them with `pnpm prisma migrate dev` for local development or `pnpm prisma migrate deploy` in CI/CD.
- The waitlist module writes to the `waitlist_entries` table via `lib/dal/waitlist.ts`. The current landing page does not expose a waitlist form.

## Available Scripts 🧰
- `pnpm dev` – start the Next.js dev server with Turbopack
- `pnpm build` – run Prisma migrations (via `prebuild`) then build for production
- `pnpm start` – serve the production build
- `pnpm lint` – execute the repository ESLint configuration
- `pnpm prisma <command>` – forward arbitrary Prisma CLI commands (generate, migrate, studio, etc.)

## Project Structure 🧭
- `app/` – Next.js route handlers, layouts, API routes, and generated Prisma client
- `modules/` – UI modules
- `components/` – shared UI primitives (buttons, cards, theming controls)
- `lib/` – Prisma client factory, waitlist data access layer, schemas, and server logging
- `prisma/` – schema and migrations for the Postgres database
- `.agent/` – onboarding docs, Cal.com OpenAPI excerpt, and shared conventions

## Deployment ☁️
- Optimized for Vercel; environment variables must be defined in the project settings
- Ensure your production database and Cal.com OAuth redirect URIs match the deployed domain
- Replace or configure `@vercel/analytics` if you use a different analytics provider

## Useful Links 🔗
- [Cal.com OAuth 2.0 Docs](https://cal.com/docs/api-reference/v2/oauth-clients/)
- [Next.js App Router Docs](https://nextjs.org/docs/app)
- [Prisma Documentation](https://www.prisma.io/docs)
- [AGENTS.md](./AGENTS.md) – living brief for contributor onboarding

## Landing page previews

Start `pnpm dev` and open one of these paths. The header appearance control
switches Light, Dark and System independently of the seasonal schedule.

| Path | Result |
| --- | --- |
| `/` | Browser-local date and automatic schedule |
| `/?theme=default&date=2026-12-25` | Desk calendar |
| `/?theme=year-of-the-goat` | February 5, 2027 paper-cut |
| `/?theme=lunar-new-year` | February 6, 2027 lunar calendar |
| `/?date=2027-02-12` | Final day of the lunar display |
| `/?theme=default&date=2027-09-30` | Long month and two-digit day |
| `/?date=2027-01-01&motion=replay` | December 31 to January 1 page turn |
| `/?date=2027-02-07&motion=replay` | Lunar turn with both lunar labels |
| `/?theme=year-of-the-goat&motion=replay` | Fold out the paper-cut card |
| `/?theme=default&date=2027-09-30&motion=off` | Still frame for comparison |

Preview overrides apply only in development and are never saved. An explicit theme
wins over the date schedule. A date outside the lunar mapping has no lunar label.
The production homepage uses the browser's date and refreshes at local midnight.

### Motion and interaction

The first visit in a tab plays the paper mechanism once. Click or tap the
paper, or focus it and press Enter or Space to replay without changing the
date. A local midnight within one calendar theme turns the page. Crossing a
season boundary swaps the entire scene. The appearance menu changes lighting
independently. Reduced motion takes precedence over replay.

The CSS entrance runs on the server-rendered layout. The browser decodes
only the requested photograph and reuses it for the still and canvas textures.
The turn and card renderers are loaded on demand. The moving paper carries
a raster copy of the previous SVG print. A turn onto February 6 omits the
unmapped previous lunar label. The card uses traced masks and reconstructed
paper behind the cutouts. Both effects release their temporary drawing surfaces
and finish on the original artwork.

### Adding a seasonal theme

1. Place standalone `light.webp` and `dark.webp` files in `public/landing/<id>/`.
   Use matching dimensions and framing for each appearance pair. Add
   `mobile-light.webp` and `mobile-dark.webp` if the mobile composition differs.
2. Add an entry to `seasonalThemes` in `modules/landing/themes.ts`. Supply a
   unique ID, enabled flag, priority, rules, palettes and artwork. Copy overrides
   are optional. Use zero-padded local dates for `exact` and inclusive `range`
   rules. Use month-day strings for `annual` rules, including cross-year
   windows such as `12-31` through `01-03`. Highest enabled priority wins,
   then declaration order. The default is the unconditional fallback.
3. Set the source dimensions in pixels. Desktop width, right margin and vertical
   offset are percentages of container width. For calendars, supply a blank paper
   face and the month baseline center in image pixels, plus the print scale.
   Add verified lunar labels for each applicable date. Paper-cut scenes use alt text.
4. When the physical composition changes, adapt the paper corners, ring pivots
   and decorative positions in `modules/landing/motion/geometry.ts` or the
   card masks in `motion/paperCut.ts`. These coordinates use the original
   image dimensions. Confirm alignment on desktop and mobile during playback.
5. Preview both appearances and add boundary cases to
   `modules/landing/calendar.test.ts`. Run `node --import tsx --test modules/landing/calendar.test.ts`
   and `pnpm lint`. Use `pnpm exec next build` to build without the Prisma migration hook.
