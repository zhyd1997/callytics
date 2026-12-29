![Callytics Logo](./public/logo/callytics-logo-wordmark-dark.png#gh-dark-mode-only)
![Callytics Logo](./public/logo/callytics-logo-wordmark-light.png#gh-light-mode-only)

# Callytics ✨

Lightweight analytics for Cal.com workspaces. Callytics gives teams instant visibility into meetings, event types, and booking trends without maintaining a bespoke reporting stack. 📊

## Features 💡
- OAuth 2.0 flow for Cal.com accounts with stateful callback handling 🔐
- Postgres-backed waitlist capture powered by Prisma Accelerate 📨
- Interactive landing hero styled to mirror Cal.com's product aesthetic and OAuth CTA ⚡️
- Analytics dashboard refreshed with the Cal.com palette, motion charts, and dark-mode friendly glows 📈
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

The `preinstall` script runs `prisma generate` so the generated client is always in sync. Turbopack handles hot reloading during development.

### Environment Variables 🌱
| Variable | Required | Description | Default |
| --- | --- | --- | --- |
| `DATABASE_URL` | Yes | PostgreSQL connection string used by Prisma | – |
| `CAL_OAUTH_CLIENT_ID` | Yes | OAuth client ID from your Cal.com developer app | – |
| `CAL_OAUTH_CLIENT_SECRET` | Yes | OAuth client secret from Cal.com | – |
| `CAL_OAUTH_REDIRECT_URI` | Optional | Explicit redirect URI to override the auto-detected callback | `http://localhost:3000/api/cal/oauth/callback` |
| `CAL_OAUTH_TOKEN_ENDPOINT` | Optional | Alternate Cal.com token endpoint (sandbox/self-hosted) | `https://api.cal.com/v2/oauth/token` |

Optional variables only need to be set when you diverge from the default local flow.

### Cal.com OAuth Setup 🤝
- Register a **Confidential OAuth App** inside the Cal.com developer portal.
- Configure the redirect URI to `http://localhost:3000/api/cal/oauth/callback` (or your deployed domain).
- Copy the client ID and secret into your `.env.local`.
- During the auth redirect the callback verifies the `state` cookie and exchanges the code for access/refresh tokens at `CAL_OAUTH_TOKEN_ENDPOINT`. Tokens are returned to the caller and should be persisted securely (e.g., server-side store).

#### Automatic Token Refresh 🔄
Callytics automatically refreshes expired Cal.com access tokens:
- When server actions request an access token, the system checks if it's expired or within 5 minutes of expiry
- If expired, it automatically calls Cal.com's refresh token endpoint (`POST https://app.cal.com/api/auth/oauth/refreshToken`)
- The database is updated with new tokens transparently
- No manual intervention required - your API calls just work!

The refresh logic is implemented in `lib/auth/refresh-token.ts` and integrated into server actions via `getValidAccessToken(userId)`.

### Database & Prisma 🗄️
- Prisma schema lives in `prisma/schema.prisma` and generates the client under `app/generated/prisma`.
- Migrations are stored in `prisma/migrations`. Apply them with `pnpm prisma migrate dev` for local development or `pnpm prisma migrate deploy` in CI/CD.
- The waitlist module writes to the `waitlist_entries` table via `lib/dal/waitlist.ts`.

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
- `lib/` – Prisma client factory, waitlist data access layer, and schemas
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
