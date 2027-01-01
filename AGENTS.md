# AGENTS

## Project Snapshot
- Callytics is a lightweight analytics dashboard for Cal.com users.
- Get instant insights into meetings, event types, and booking trends without a custom backend.
- Built with Next.js 16, Tailwind CSS v4, and Prisma.
- Cal.com OAuth 2.0 flow authenticates users via Better Auth and exchanges tokens at `https://app.cal.com/api/auth/oauth/token`.
- The landing page uses component CSS Modules in `modules/landing/`. Overview styles are scoped in `modules/dashboard/overview/overview.module.css`.

## Code Map
- `app/layout.tsx`: root layout, font loading, metadata, and analytics wiring
- `components/BrandMark.tsx`: cropped Callytics mark shared by landing, dashboard, and legal pages
- `.agent/cal-com-openapi-spec.yaml`: Cal.com API v2 OpenAPI excerpt kept in sync with the official docs
- `.agent/coding-style.md`: shared coding conventions for components, styling, async flows, and quality gates
- `.agent/react-component-template.md`: starter client component snippet for quick copy/paste usage
- `modules/landing/App.tsx`: homepage layout, shared Cal.com sign-in state, and local date selection
- `modules/landing/themes.ts`: seasonal schedules, palettes, copy, artwork and print coordinates
- `modules/landing/calendar.ts`: pure schedule resolver, preview validation and local midnight calculation
- `modules/landing/LandingArtwork.tsx`: decoded artwork crossfade and SVG calendar typography
- `modules/landing/motion/useScene.ts`: responsive image selection, session playback and reduced motion
- `modules/landing/motion/ArtworkMotion.tsx`: replay button, visibility and frame lifecycle for the lazy page-turn and paper-cut renderers
- `modules/dashboard/overview/`: weekly metrics, activity, calendar, daily agenda and header
- `modules/dashboard/insights/`: Booking trends, time patterns and attendee time zones
- `lib/dal/bookingPages.ts`: shared cursor walker for Overview and Insights bookings
- `lib/dal/bookingDetail.ts`: on-demand booking detail with host ownership checks
- `lib/dal/schedules.ts`: default schedule lookup for utilization
- `app/dashboard/booking-detail.ts`: authenticated server action for meeting detail
- `app/demo/page.tsx`: statically prerendered demo entry; URL filters are applied in the browser
- `app/demo/DemoApp.tsx`: client demo shell that reads search params and rebuilds fixture views
- `app/demo/fixture.ts`: demo-only timeline and example week
- `lib/dto/overviewBuild.ts`: client-safe overview assembly shared by dashboard loaders and the demo
- `lib/dto/insights/`: client-safe insights planning, loading orchestration, and tab DTO assembly
- `app/page.tsx`: static landing entry with route-scoped Inter
- `app/dashboard/page.tsx`: authenticated server entry point for Overview and Insights
- `app/dashboard/sections.tsx`: async Server Components that stream profile, Overview, and Insights sections
- `lib/auth/dashboard-access.ts`: request-scoped session and token helpers shared by streamed dashboard sections
- `lib/auth/dashboard-request.ts`: shared dashboard request ID, clock, and AsyncLocalStorage wrapper
- `lib/dashboard/load.ts`: cached Overview, Insights, profile, and filter loaders for component-level streaming
- `modules/dashboard/DashboardChrome.tsx`: dashboard shell that stays interactive while independent sections load
- `app/dashboard/loading.tsx`: route-level loading fallback for the dashboard
- `app/dashboard/error.tsx`: client-side error boundary for the dashboard route
- `app/api/cal/bookings/route.ts`: proxy to Cal.com bookings endpoint enforcing DTO validation and auth pre-checks
- `app/globals.css`: warm paper and charcoal tokens shared by legal pages and overlays
- `public/`: static assets (favicon, etc.) served as-is by Next.js
- `eslint.config.mjs`: workspace lint rules; lint runs with `pnpm lint`
- `app/api/cal/oauth/callback/route.ts`: forwards the Cal.com OAuth callback to Better Auth ([docs](https://cal.com/docs/api-reference/v2/oauth))
- `lib/auth/refresh-token.ts`: Auto-refresh utilities for Cal.com OAuth tokens; `getValidAccessToken(userId)` returns valid tokens, refreshing if expired
- `constants/oauth.ts`: Cal.com OAuth endpoints including `CAL_REFRESH_TOKEN_URL`
- `lib/schemas/calBookings.ts`: legacy offset-based API schemas
- `lib/dto/calBookings.ts`: Normalization helpers and higher-level getters (summary, top bookings) built atop the DAL
- `lib/dal/calBookings.ts`: Low-level fetchers returning raw Cal.com API responses with typed error handling
- `lib/logger/server.ts`: server-only structured logger with child context and request correlation
- `lib/logger/config.ts`: log levels, allowlisted fields and production JSON vs local pretty output
- `lib/errors.ts`: stable Cal.com and OAuth error codes independent of the logger
- `app/(marketing)/waitlist/actions.ts`: preserved waitlist server action; the current landing page does not call it
- `lib/dto/insights/filters.ts`: client-safe Insights filter model, including historical event-type catalog assembly
- `lib/dto/insights/optional.ts`: shared optional Cal.com Insights endpoint logging

## Local Development
- Install deps with `pnpm install` (Node 18.18+ recommended for Next 16)
- Start the dev server via `pnpm dev` (Turbopack enabled by default); visit http://localhost:3000
- Use `pnpm exec next build` for a UI-only build. `pnpm build` runs `prisma migrate dev` first. Serve production output via `pnpm start`.

## Testing & Quality
- Run `node --import tsx --test modules/landing/calendar.test.ts` for calendar and theme tests. See README for local previews.
- Run `node --require ./lib/logger/test-preload.cjs --import tsx --test lib/auth/cal-provider.test.ts lib/dto/overview.test.ts lib/insights/insights.test.ts lib/insights/contracts.test.ts lib/logger/logger.test.ts lib/auth/refresh-token.test.ts lib/dal/overview.errors.test.ts app/api/cal/bookings/route.test.ts` for OAuth fixtures, Overview data, Insights contracts, logging and error-handling tests. The preload stubs `server-only` so Node can import server modules.
- Run `pnpm lint` before committing; ESLint is the current quality gate
- Server modules must use the structured logger instead of `console`. Keep tokens, cookies, emails, booking payloads and raw upstream bodies out of logs.

## Conventions
- Favor server components unless client interactivity is required; mark client modules with the `"use client"` directive
- Co-locate component styles or variants within the `app/` route segment where they are consumed
- Keep copy constants and configuration in module scope to leverage static optimization
- Keep homepage tokens, shell and shared controls in `modules/landing/landing.module.css`. Put component styles and breakpoints in the corresponding header, hero, artwork or footer CSS Module. Compose entrance animations from `motion/entrance.module.css` and keep artwork effects in `motion/artworkMotion.module.css`.
- Keep the mobile breakpoint in the landing CSS Modules in sync with `motion/useScene.ts`. Use `?motion=off` to compare static captures and `?motion=replay` for animation checks in development.
- Reference `.agent/coding-style.md` for deeper guidance and drop reusable snippets like client component templates in `.agent/` when they would help future updates

## Deployment Notes
- Intended hosting target is Vercel; other platforms require configuring environment variables and analytics integrations manually
- Ensure `@vercel/analytics` is configured or swapped for an alternative before production rollout

## Open Questions
- Production analytics strategy beyond the default Vercel snippet
- Additional routes, data sources, or APIs needed to move beyond the placeholder copy

## Integration Notes
- Overview uses `lib/dal/calProfile.ts`, `lib/dal/bookingPages.ts`, `lib/schemas/bookings.ts` and `lib/dto/overview.ts` for the profile, cursor contract (2026-05-01), local boundaries and minimal browser data. Keep credentials and participant processing on the server.
- Keep `/api/cal/bookings` and older summary helpers on the separate offset-based contract. Insights combines cursor bookings with optional user-scoped Insights, event types and the default schedule. Fetch booking details only on demand and check ownership. See README for source and fallback rules. Never pass access tokens from Overview to the proxy.
- Call `fetchCalBookingSummaryByStatus` when you only need aggregate counts per status; it fetches a single booking slice and returns `{ status, totalItems }`.
- Use `fetchTopUpdatedBookings` to retrieve the three most recently updated bookings with `{ data, error, totalItems }`, where `totalItems` honors the API's pagination counts.

## Logging and Errors
- Import the logger from `lib/logger/server.ts` in server-only modules. Do not import it from client components.
- Use `LOG_LEVEL` (`debug`, `info`, `warn`, `error`) to control verbosity. The default is `info`. Production emits JSON to stdout/stderr.
- Name events with stable dotted identifiers such as `auth.token.refresh.failed` or `dashboard.load.failed`.
- DAL code should throw typed errors with operation metadata. Authentication owns token lifecycle logs. Route handlers and dashboard loaders report terminal failures once.
- Correlate a dashboard load or bookings proxy call with a locally generated `requestId`. Do not invent identifiers when no request context exists.
- On Vercel, inspect production logs in the project's Logs view and filter by `event`, `code` or `requestId`.

## Token Refresh
- Access tokens are automatically refreshed when expired (or within 5 minutes of expiry)
- Server loaders use `getValidAccessToken(userId)` from `lib/auth/refresh-token.ts` which handles refresh transparently
- Refresh tokens are stored in the `Account` table via Better Auth's genericOAuth plugin
- The refresh flow calls Cal.com's `POST https://app.cal.com/api/auth/oauth/refreshToken` endpoint
- If a refresh token expires or fails, users must re-authenticate via OAuth
- For new integrations requiring Cal.com API access, always use `getValidAccessToken(userId)` instead of fetching tokens directly

Keep this file current so future agents can onboard quickly.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
