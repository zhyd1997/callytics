# AGENTS

## Project Snapshot
- Callytics is a lightweight analytics dashboard for Cal.com users.
- Get instant insights into meetings, event types, and booking trends without a custom backend.
- Built with Next.js 16, Tailwind CSS v4, and Prisma.
- Cal.com OAuth 2.0 flow authenticates users via Next.js async cookies and exchanges tokens at `https://api.cal.com/v2/oauth/token`.
- The landing page uses component CSS Modules in `modules/landing/`. The dashboard keeps the shared tokens in `app/globals.css`.

## Code Map
- `app/layout.tsx`: root layout, font loading, metadata, and analytics wiring
- `.agent/cal-com-openapi-spec.yaml`: Cal.com API v2 OpenAPI excerpt kept in sync with the official docs
- `.agent/coding-style.md`: shared coding conventions for components, styling, async flows, and quality gates
- `.agent/react-component-template.md`: starter client component snippet for quick copy/paste usage
- `modules/landing/App.tsx`: homepage layout, shared Cal.com sign-in state, and local date selection
- `modules/landing/themes.ts`: seasonal schedules, palettes, copy, artwork and print coordinates
- `modules/landing/calendar.ts`: pure schedule resolver, preview validation and local midnight calculation
- `modules/landing/LandingArtwork.tsx`: decoded artwork crossfade and SVG calendar typography
- `modules/landing/motion/useScene.ts`: responsive image selection, session playback and reduced motion
- `modules/landing/motion/ArtworkMotion.tsx`: replay button, visibility and frame lifecycle for the lazy page-turn and paper-cut renderers
- `modules/dashboard/App.tsx`: client dashboard shell with Cal.com gradients and analytics modules
- `app/page.tsx`: static landing entry with route-scoped Inter
- `app/dashboard/page.tsx`: server component entry point that renders the dashboard `App`
- `app/dashboard/loading.tsx`: route-level loading fallback for the dashboard
- `app/dashboard/error.tsx`: client-side error boundary for the dashboard route
- `app/api/cal/bookings/route.ts`: proxy to Cal.com bookings endpoint enforcing DTO validation and auth pre-checks
- `app/globals.css`: global styles, Tailwind resets, and custom tokens
- `public/`: static assets (favicon, etc.) served as-is by Next.js
- `eslint.config.mjs`: workspace lint rules; lint runs with `pnpm lint`
- `app/api/cal/oauth/callback/route.ts`: Cal.com OAuth 2.0 redirect handler exchanging auth codes for tokens ([docs](https://cal.com/docs/api-reference/v2/oauth-clients/))
- `lib/auth/refresh-token.ts`: Auto-refresh utilities for Cal.com OAuth tokens; `getValidAccessToken(userId)` returns valid tokens, refreshing if expired
- `constants/oauth.ts`: Cal.com OAuth endpoints including `CAL_REFRESH_TOKEN_URL`
- `lib/schemas/calBookings.ts`: Zod schemas for Cal.com bookings payloads plus server-action input validation
- `lib/dto/calBookings.ts`: Normalization helpers and higher-level getters (summary, top bookings) built atop the DAL
- `lib/dal/calBookings.ts`: Low-level fetchers returning raw Cal.com API responses with typed error handling
- `app/(marketing)/waitlist/actions.ts`: server action for waitlist joins used by landing UI
- `app/(dashboard)/bookings/actions.ts`: server action wrapper around Cal bookings DAL for dashboard flows; uses auto-refresh tokens

## Local Development
- Install deps with `pnpm install` (Node 18.18+ recommended for Next 16)
- Start the dev server via `pnpm dev` (Turbopack enabled by default); visit http://localhost:3000
- Use `pnpm exec next build` for a UI-only build. `pnpm build` runs `prisma migrate dev` first. Serve production output via `pnpm start`.

## Testing & Quality
- Run `node --import tsx --test modules/landing/calendar.test.ts` for calendar and theme tests. See README for local previews.
- Run `pnpm lint` before committing; ESLint is the current quality gate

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
- Replace mock meeting data by invoking `fetchCalBookingsAction` in server components or delegating via `/api/cal/bookings` for client-side usage.
- Map `NormalizedCalBookingsResponse.items` into `Meeting` domain objects to keep dashboard modules typed until Cal data replaces mocks.
- Thread authenticated Cal.com access tokens through cookies or secure storage so both the server action and API route can read them without exposing secrets client-side.
- Call `fetchCalBookingSummaryByStatus` when you only need aggregate counts per status; it fetches a single booking slice and returns `{ status, totalItems }`.
- Use `fetchTopUpdatedBookings` to retrieve the three most recently updated bookings with `{ data, error, totalItems }`, where `totalItems` honors the API's pagination counts.

## Token Refresh
- Access tokens are automatically refreshed when expired (or within 5 minutes of expiry)
- Server actions use `getValidAccessToken(userId)` from `lib/auth/refresh-token.ts` which handles refresh transparently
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
