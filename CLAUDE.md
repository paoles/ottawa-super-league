# Ottawa Super League

Mobile-first web app for the Ottawa Super League golf league at The Meadows Golf & Country Club.

## Tech Stack

- Next.js 16 (App Router), TypeScript, Tailwind CSS v4, shadcn/ui
- Drizzle ORM + libSQL (local SQLite dev / Turso cloud production)
- Recharts for charts, react-hook-form + zod for forms
- bcryptjs for password hashing
- Roboto + Dancing Script fonts, green (#186732) primary branding

## Commands

```bash
npm run dev          # Start dev server
npm run build        # Production build
npm run db:generate  # Generate Drizzle migrations
npm run db:push      # Push schema to database
npm run db:seed      # Seed database with Summer Tour 2025 data
npm run db:studio    # Open Drizzle Studio
npm run db:import-past  # Idempotent import of 2023/2024 data from Past Data.xlsx
npx tsx scripts/hash-password.ts "password"  # Generate bcrypt hash for .env.local
npx tsx scripts/migrate-add-is-active.ts        # Idempotent ALTER — reads TURSO_* from env (pattern for future migrations)
npx tsx scripts/migrate-add-is-commissioner.ts  # Idempotent ALTER + sets Nico as commissioner
npx tsx scripts/migrate-add-seasons.ts          # Idempotent — creates `seasons`, records 2023–2026 as ended
npx tsx scripts/migrate-add-champions.ts       # Idempotent — creates `champions` + `champion_photos`, adds the original winners
npx vercel env pull .env.vercel.production --environment=production  # Pull prod env vars (file is gitignored; rm when done)
```

## PWA / Icons

- Favicon + browser tab icon: `favicon-32x32.png` (32x32) + `logo-app.png` (500x500) — set via `icons.icon` array in `layout.tsx` metadata
- iOS home screen icon: `apple-touch-icon.png` (180x180) — set via `icons.apple` in `layout.tsx` metadata
- iOS app title when saved to home screen: "Super League" — set via `appleWebApp.title` in `layout.tsx` metadata
- Android home screen: `src/app/manifest.ts` — name/short_name = "Super League", icons = `icon-192.png` (192x192) + `logo-app.png` (500x500), theme_color = `#186732`, display = standalone
- Icon files in `/public/`: `logo-app.png` (500x500 source), `apple-touch-icon.png` (180x180), `icon-192.png` (192x192), `favicon-32x32.png` (32x32), `favicon-16x16.png` (16x16) — all generated from `logo-app.png` via sharp
- `logo-icon-trimmed.png` (`logo-icon.png` with its transparent margin cut off, 382x194) is the nav header logo (`header.tsx`, `h-8` phones / `h-9` from `sm`); there is no "Ottawa Super League" wordmark beside it at any size. Not used for favicon/PWA
- No `src/app/icon.png` or `favicon.ico` — metadata `icons.icon` is the sole favicon source

## Architecture

- All stats (W/L/T, leaderboard rankings, averages) computed at read time from raw score rows
- Handicap differential stored per score record (computed at insert time, never changes)
- Win/Loss/Tie auto-calculated by grouping scores by round_date + course (lowest score wins). Replays of a nine on the same day are separate contests (`splitIntoRounds` in `src/lib/win-loss.ts`, using `created_at` to keep scores entered together in one round)
- Rendering split: `/` is ISR (5-min revalidate). `/leaderboard`, `/statistics`, `/players`, `/players/[slug]` read `searchParams.year` and are dynamic — every request hits the DB. Archive views are query-param variants of the same routes, not separate pages.
- Score submission: POST /api/scores → validates player IDs exist → DB insert → `revalidatePath("/", "/leaderboard", "/statistics", "/players", "/players/{slug}")`. Archive views are dynamic so don't need extra revalidation regardless of which season the score belongs to.
- `players.is_active` boolean (default `true`) gates whether a player appears in the Input Score picker; inactive players keep their historical scores and remain visible when an archived year is selected. Admins toggle via the edit form from `/admin/players`. Schema: `integer("is_active", { mode: "boolean" }).notNull().default(true)`
- `players.is_commissioner` boolean (default `false`) marks the current commissioner; toggled via the edit form. Schema: `integer("is_commissioner", { mode: "boolean" }).notNull().default(false)`. The commissioner receives a filled gold **C** circle badge (`CommissionerBadge` in `src/components/shared/badges.tsx`) on every player-facing surface (leaderboard table, leaderboard mobile cards, player directory, player profile header). Pages call `getCommissionerSlug(season)` (`src/lib/season-state.ts`): an open season uses the `is_commissioner` flag, an ended one uses `seasons.commissioner_id`. All components that show the badge accept a `commissionerSlug?: string` prop — never hardcode a slug in components.
- **Self-serve player creation**: `/scores` step 3 has a dashed green "Can't find your name? Add a new player" button below the picker; opens a Dialog → POST `/api/players` (public, no auth) with `{ name }` → server forces `isSocial: true, isActive: true`, returns `{id, name}`; new player auto-selected in the form. `score-form.tsx` owns the players list in `useState` so additions appear immediately. `/api/players` POST revalidates `/scores` and `/admin/players`
- Score form: 5-step wizard (Date → Course → Players → Scores → Review); tee box set per player in step 3; step-tee.tsx is unused dead code
- Score page heading: Dancing Script `text-4xl font-bold text-primary` + green decorative divider; stepper uses `React.Fragment` with `h-0.5 flex-1` connector lines between circles (gray=upcoming, green=completed)
- Per-player tee: stored in FormData as Map<number, Tee>; API payload includes tee per player entry
- Score step: suggestions (avg±2 buttons) shown before entry; −/+ buttons shown after entry; handicap hidden (review only)
- Score success screen: two buttons — **"Same Players, New Course"** (primary, keeps `selectedPlayers` + `tees` + `roundDate`, clears `course` + `scores`, jumps to step 2 — for back nine) and **"Submit More Scores"** (outline, full reset to step 1)
- Course tile order: North/East top row, West/South bottom row
- Route groups: public pages in `src/app/(public)/` (Header/Footer layout), admin in `src/app/admin/` (AdminNav layout)

## Seasons & Archives

- Season is **derived from `roundDate`** (no schema column) — `YYYY-%` LIKE predicate via `seasonWhereClause(year)` in `src/lib/season.ts`
- **Which seasons exist is stored in the `seasons` table** (`year` PK, `ended_at`, `commissioner_id`) — never hardcode years. Newest year = active season; `ended_at IS NULL` = open for scores. Read via `getSeasonState()` in `src/lib/season-state.ts` (`{ activeSeason, isOpen, years, rows }`, React-cached per request); route handlers use the uncached `readSeasonState()`
- **Season lifecycle is run from `/admin/season`** (`SeasonManager` → POST `/api/admin/season` with `action: end | reopen | start | cancel`). End closes score entry and freezes the commissioner onto the season row; final standings stay live through the off-season. Start creates next year's row and sets the roster (`is_active`) and commissioner in one `db.batch`. Cancel undoes a start while the new season has 0 rounds. Every action ends with `revalidatePath("/", "layout")`
- POST `/api/scores` rejects submissions when the season is ended (409) or `roundDate` is outside the active year (400). `/scores` shows a "season is complete" card while closed
- Client components get `{ activeSeason, years }` from `useSeasons()` (`SeasonProvider`, mounted in the `(public)` layout)
- `await resolveSeasonParam(raw)` in `src/lib/season-state.ts` validates `searchParams.year` and returns `{ season, isActive, isOpen }`; unknown years fall back to the active season
- Every season-scoped function in `src/lib/stats.ts` takes a **required** `season: number`: `getLeaderboardData`, `getPlayerProfile`, `getPlayerHistory`, `getScoreTrends`, `getCourseBreakdowns`, `getScoreDistribution`, `getLeagueSummary`, `getPlayersWithStats`
- Cross-season aggregates (NOT season-scoped) live in the same file:
  - `getLeagueYearlyAverages()` and `getPlayerYearlyAverages(slug)` both return `YearlyAverage[]` (`{ year, average: number | null, rounds }`) with one row per season in the `seasons` table (ascending). Years with no rounds get `average: null` so the chart's X-axis stays consistent across players. Implementation uses Drizzle `sql` aggregates: `CAST(substr(roundDate, 1, 4) AS INTEGER) AS year` + `AVG(score)` + `COUNT(*)` GROUP BY year. Player variant adds `.innerJoin(players, eq(scores.playerId, players.id)).where(eq(players.slug, slug))`.
  - `getTopRoundsAllTime(limit = 5)` returns `TopRound[]` (`{ playerName, slug, course, date, score }`) sorted by `score asc, date asc` LIMIT `limit`. Powers the "Top 5 Best Rounds — All Time" card on `/statistics`.
  - `getPlayerTopRoundsAllTime(slug, limit = 5)` is the per-player variant; same shape, filtered by `players.slug = slug`. Powers the "Top 5 Best Rounds — All Time" card on `/players/[slug]`.
  - `YearlyAverage` and `TopRound` types are exported from `src/lib/stats.ts` (not from `src/types/`).
- `getLeaderboardData` excludes 0-GP rows (historical-only players don't appear on seasons where they didn't play); `getPlayersWithStats` also filters `gp > 0`
- **Archive access is via query param, not a separate route tree.** `/leaderboard`, `/statistics`, `/players`, `/players/[slug]` each read `searchParams.year`. Live = no query param. Archive = `?year=2024` etc. There is no `/seasons/[year]/*` directory.
- **`<YearDropdown />`** (`src/components/seasons/year-dropdown.tsx`) — `"use client"` native select inside a white pill (`rounded-full bg-card shadow-soft`, `text-sm font-semibold text-primary`) with a `ChevronDown` icon overlaid via absolute positioning. Options: every season, newest first (no "· Live" suffix). On change: pushes `pathname` (when selected = active season, drops the query string entirely) or `${pathname}?year=${year}`. `allOption` prop (only `/players` and `/players/[slug]` pass it) adds an **All** option first, which pushes `?year=all` (`ALL_SEASONS` in `src/lib/constants.ts` — keep it there: a server page can't import a plain value from a `"use client"` file). Used on all four pages, sits to the right of the page heading via `relative` parent + `absolute inset-y-0 right-0 flex items-center translate-y-1` positioning so the centered Dancing Script title isn't shifted.
- Title text stays static across years ("Leaderboard", "Statistics", "The Players", `<player name>`) — the year is only conveyed through the dropdown. Don't render `2024 Statistics` etc.
- `/players/[slug]` is dynamic (no `generateStaticParams`, no `revalidate = 300`). 404 only when `getPlayerProfile(slug, season) === null` (player slug doesn't exist anywhere). When the player exists but `gp === 0` for the selected year, `PlayerProfileClient` renders a dashed-border empty-state card ("No rounds played in this season. Use the year selector above to view another season.") in place of charts/tables. Header (avatar + name + dropdown) still renders.
- Component props for reusability:
  - `LeaderboardTable` / `LeaderboardCard`: `playerHrefSuffix?: string` (default `""`) — appended after `/players/{slug}`, e.g. `?year=2024`. Plus `commissionerSlug?: string`.
  - `PlayerCard`: `hrefSuffix?: string` (default `""`), `commissionerSlug?: string`.
  - `StatisticsClient`: `playersHref?: string` (default `/players`) and `playerHrefSuffix?: string` (default `""`). Heading, divider, and the footer pills (Player Profiles, Our History) live in the page (`statistics/page.tsx`), not the client component. Component is body-only.
  - `PlayerProfileClient`: `backHref?: string`, `commissionerSlug?: string`. Embeds `<YearDropdown />` in its header row. Does not accept or render a season label — title is the player name regardless of year.
- Score mutation routes (`/api/scores`, `/api/admin/scores/[id]`): always revalidate the live ISR-eligible paths (`/`, `/leaderboard`, `/statistics`, `/players`, `/players/{slug}`). Archive views are dynamic so don't need explicit revalidation — they always render fresh.
- Import pipeline: `scripts/import-past-data.ts` reads 2023/2024 sheets from `Past Data.xlsx`, normalizes Meadows N/E/S/W → North/East/South/West, resolves short names via per-sheet J/K alias column map, coerces out-of-year dates to the sheet's year, recomputes handicap via `calculateHandicapDiff()`, and is idempotent (deletes existing `LIKE '2023-%' OR '2024-%'` rows before re-inserting). `(Social)` suffix in alias column K sets `isSocial: true`
- `/history` **Data Archive Links**: all 7 year pills (2025–2019) are external — 2025 → `sites.google.com/view/ottawasuperleague/home`, 2024/2023/2022/2021/2020/2019 → respective Google Sheets (bordered pill with `ExternalLink` icon, `target="_blank"`). The internal archive is reached via the per-page year dropdown — no "Browse Archive" pill on `/history` or anywhere else.

## Admin

- Single-admin auth via bcrypt password hash + HMAC-signed session cookie
- Env vars: `ADMIN_PASSWORD_HASH` (bcrypt hash), `ADMIN_SESSION_SECRET` (32-byte hex random secret)
- Generate session secret: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
- **In `.env.local`**: escape `$` as `\$` in the hash value (Next.js interpolates `$` otherwise)
- **On Vercel**: paste the raw hash with plain `$` signs — no escaping needed
- Generate hash: `npx tsx scripts/hash-password.ts "yourpassword"` — prints both raw and escaped versions
- Middleware (`src/middleware.ts`) protects `/admin/*` and `/api/admin/*` (except `/admin/login`); every admin API handler also calls `isAuthenticated()` itself, so middleware is never the only lock
- Admin layout (`src/app/admin/layout.tsx`) is a client component — hides nav on `/admin/login`
- Session cookie set directly on `NextResponse` in the login route handler (not via `cookies()` from next/headers)
- Admin routes: `/admin` (dashboard with CSV export buttons), `/admin/players` (CRUD), `/admin/scores` (edit/delete), `/admin/season` (end / reopen / start season), `/admin/champions` (tournament winners + photos)
- Admin API: POST `/api/admin/players`, PUT/DELETE `/api/admin/players/[id]`, PUT/DELETE `/api/admin/scores/[id]`
- **Champions**: `ChampionManager` → POST `/api/admin/champions`, PUT/DELETE `/api/admin/champions/[id]` (form data, optional `photo`). `champions.tournament` is free text, so a new tournament is just a new name. The browser shrinks photos to a 1200px JPEG (`src/lib/resize-photo.ts`); they are stored in `champion_photos` and served by `/champion-photos/[id]` with a new id per upload (cached forever). `photo_url` may also be a `/winners/...` file in `/public`, or null (trophy placeholder)
- Player delete blocked if player has scores (409 Conflict)
- Score edit recalculates handicap differential automatically
- Admin Players list (`src/app/admin/players/page.tsx`): compact table with Name / GP / Edit·Delete columns; no inline Active toggle. Name cell shows circle pills: gold **C** (`border-yellow-400 text-yellow-500`) for commissioner, green **S** (`border-primary/40 bg-primary/10 text-primary`) for Social, muted **×** icon (`border-muted-foreground/30 bg-muted`) for inactive. Inactive rows render at `opacity-60`. Active/Commissioner toggled via edit form only.
- `PlayerForm` (`src/components/admin/player-form.tsx`) has "Active this season" + "Commissioner" switches on create/edit; `playerCreateSchema` / `playerUpdateSchema` in `src/lib/validations.ts` both require `isActive: boolean` and `isCommissioner: boolean`
- Public `/api/players` route: GET returns `{id, name}[]`; POST accepts `{ name }` (validated by `publicPlayerCreateSchema`), no auth, always creates as Social + Active

## Production & Deployment

- Hosted on Vercel (project `ottawa-super-league`, team `paoles-projects-259efc15`, project ID in `.vercel/project.json`); domain `ottawasuperleague.vip` + `www.ottawasuperleague.vip`; region `iad1`
- Production DB: Turso cloud (`libsql://ottawa-super-league-paoles.aws-us-east-2.turso.io`); env vars `TURSO_DATABASE_URL` + `TURSO_AUTH_TOKEN` + `ADMIN_PASSWORD_HASH` + `ADMIN_SESSION_SECRET` set on Vercel production
- `.env.local` points at the local SQLite file (`file:./data/osl.db`); to run scripts against prod Turso, pull prod env first:
  ```bash
  npx vercel env pull .env.vercel.production --environment=production
  export $(grep -E "^TURSO_(DATABASE_URL|AUTH_TOKEN)=" .env.vercel.production | sed 's/"//g' | xargs -d '\n')
  # run your script
  rm .env.vercel.production
  ```
  The pulled file is gitignored but ALWAYS delete it when done.
- **Schema migrations to Turso**: `drizzle-kit push` doesn't load `.env.local`, and pushing silently can diverge dev from prod. Use ad-hoc idempotent `@libsql/client` scripts that PRAGMA-check before altering — `scripts/migrate-add-is-active.ts` is the canonical pattern (reads `PRAGMA table_info(<table>)`, no-ops if the column is already there, safe to re-run). Dev + prod must both get the migration; forgetting prod = build failure (`SQL_INPUT_ERROR: no such column: ...`)
- **Archive pages are dynamic**, so the old "prerender-before-data" gotcha no longer bites for `?year=` views — they always render against fresh DB state. The homepage `/` is still ISR (5-min revalidate); after data imports it picks up automatically on the next revalidation tick.
- **Canonical deployment order for schema-changing + data-importing releases**:
  1. Run the ALTER TABLE migration against prod Turso (pulled env + idempotent script)
  2. `git push` — Vercel build will now find the schema it expects
  3. Wait for build READY
  4. Run the data import against prod Turso (`TURSO_*= npm run db:import-past`)
  5. Delete the pulled env file
- Verify prod data landed with a direct curl probe: `curl -sL "https://ottawasuperleague.vip/leaderboard?year=2024" | grep -oE "Kevin Slack|hasn't started yet"` — presence of the latter means the import didn't land or the env var pointed elsewhere

## Security

- Session token format: `{uuid}:{issuedAt}.{hmac}` — expiration validated server-side in both middleware and auth.ts
- Login rate limiting: 5 failed attempts per IP → 15-min lockout (in-memory; resets per serverless instance)
- CSV export (`/api/export`) requires valid admin session
- Score submission validates all player IDs exist in DB before any inserts
- Security headers on all responses: HSTS, X-Content-Type-Options, X-Frame-Options: DENY, Referrer-Policy, Permissions-Policy
- CSRF: covered by SameSite=lax cookies (cross-site POST/PUT/DELETE requests do not include the cookie)
- console.error logs only error.message, never full error objects

## Course Data

4 nine-hole courses at The Meadows, all par 36. Tee boxes: White, Blue.

| Course | Tee   | CR    | Slope |
|--------|-------|-------|-------|
| East   | White | 34.7  | 124   |
| East   | Blue  | 35.9  | 128   |
| North  | White | 34.0  | 122   |
| North  | Blue  | 34.8  | 126   |
| West   | White | 34.6  | 126   |
| West   | Blue  | 35.9  | 128   |
| South  | White | 33.9  | 122   |
| South  | Blue  | 34.8  | 125   |

Handicap formula: `(Score - CR) * 113 / Slope`

## Key Rules

- Players with 10+ games played receive a numeric rank, ordered by **handicap average** (avg of per-round handicap differentials, lowest first; stroke avg breaks ties). Unranked players are listed below, also by handicap. Sorting lives in `buildLeaderboard` in `src/lib/stats.ts`, so the leaderboard, player cards, profiles and the All-seasons view all share it
- Players with <10 GP are shown but unranked (rank displays as "—")
- "(Social)" is an admin-managed tag; social players are ranked the same as regular players
- "Active" is an admin-managed per-player flag; controls visibility in the Input Score picker only. Does **not** affect leaderboard/stats/archive pages (those still use score presence). Manually re-toggled each season; new players created from the public score form are Active + Social by default
- A player can have several scores for the same course and date (a nine can be replayed, even with identical scores), so there is **no** unique constraint. POST `/api/scores` returns 409 with `existing: {name, score}[]` when one is already there; the form asks "Is this another round?" and resubmits with `allowRepeat: true`
- "Today" is always `todayInOttawa()` (`src/lib/date.ts`), never `toISOString()` (UTC rolls over in the evening); POST `/api/scores` rejects future dates

## Conventions

- All chart components must be 'use client' wrappers (Recharts requires browser APIs)
- Use `z.number()` with `valueAsNumber: true` in forms (not `z.coerce.number()`)
- CSS variables use oklch color space for the shadcn/ui theme
- Primary green: oklch(0.4 0.12 145) ≈ #186732
- Set cookies in Route Handlers via `response.cookies.set()` on the `NextResponse` object, NOT via `cookies()` from `next/headers`

## Visual Style ("Fairway" look)

- Pale green-grey page (`--background: #f4f6f5`) with borderless white cards lifted by shadow. Tokens in `globals.css` `@theme`: `rounded-card` (20px), `shadow-card`, `shadow-card-hover`, `shadow-soft` (pills, tiles), `shadow-primary` (green buttons and active pills)
- shadcn `Card` is `rounded-card bg-card shadow-card` with no border; `Button` is `rounded-full` (default variant adds `shadow-primary`, `lg` is `h-12 font-bold`)
- Link pills and filter pills are white `rounded-full bg-card shadow-soft`; course filter pills show the course's colour dot when inactive (sm+)
- Rank medals, win % colours, `CommissionerBadge` and `SocialBadge` live in `src/components/shared/badges.tsx`; use them rather than re-typing the classes
- Page headings: Dancing Script `text-4xl sm:text-[2.75rem]`; the gradient-line + green-pill divider under each heading is unchanged
- Small coloured text uses the darker shades (`green-700`, `orange-700`, `red-600`) so it stays readable

## Statistics Page Design

- Server page (`statistics/page.tsx`) reads `searchParams.year` via `resolveSeasonParam`, fetches `getScoreTrends(season)` + `getCourseBreakdowns(season)` + `getLeagueYearlyAverages()` + `getTopRoundsAllTime(5)` (last two are NOT season-scoped — pull all years) + `getPreviousSeasonTotals(season)` (per-player, per-course rounds and score totals for the next older season in `seasons`, or null for the oldest; feeds Most Improved), renders heading row (`<h1>Statistics</h1>` + `<YearDropdown />`) + green divider + `<StatisticsClient />` body + footer pills: **Player Profiles →** (solid primary, `Users` icon, → `playersHref`) and **Our History** (outline)
- Heading lives in the page, not the client component — `StatisticsClient` is body-only and starts at the course filter pills
- `StatisticsClient` is a `"use client"` component owning `selectedCourse` state. Props: `{ trends, courseBreakdowns, yearlyAverages, allTimeTopRounds, previousSeason, selectedYear, playersHref, playerHrefSuffix }` (`playersHref` = `/players` live / `/players?year=YYYY` archive; `playerHrefSuffix` = `""` live / `?year=YYYY` archive). Season-scoped sections follow the course filter; Season Averages by Year and Top 5 — All Time do not
- **Player Profiles link just above the chart**: between the summary strip and Season History, `StatisticsClient` renders a full-width green-tinted bar (`Users` icon, "Player Profiles", subtitle, chevron) linking to `playersHref`; the footer button repeats it
- **Every player name links to the player's profile** (`/players/{slug}{playerHrefSuffix}`): summary-strip holders, Season Records holders, Top 5 rows, and the chart's "View profile" links for selected players. Keep it that way when adding sections
- Layout (`flex flex-col gap-5`), from the design canvas "Stats page redesign":
  1. Course filter pills: `All | North | East | West | South` — active pill uses course color or primary green for All
  2. Season-at-a-glance strip: 6 white stat tiles (`flex-wrap gap-2.5`, each `flex-[1_1_110px] rounded-2xl shadow-soft`, value `text-2xl font-bold`): Rounds · Avg score · Best round (green, holder short name like "Kevin S.", ` +N` for ties) · Worst round (red, holder) · Median · Players. Below `md` Median and Worst get `max-md:order-1`, so phones show Rounds · Avg · Best / Players · Median · Worst (Worst under Best)
  2b. Player Profiles bar (see above)
  3. **Season History** panel, full width on its own row (gives the chart the most room)
  3b. **Season Records**, full width on the next row
  4. Grid `md:grid-cols-2`: **Course Breakdown** table (All only) + **Score Distribution** (spans both columns when a course is selected)
  5. Row from tablet up (`md:flex-row`): **Season Averages by Year** (`md:flex-1`) + **Top 5 Best Rounds** (`md:flex-[2]`) holding two tables side by side (`sm:grid-cols-2`): `{year}` (+ ` · {Course}`) and `All time`
- Panels: `rounded-card bg-card p-5 shadow-card`, title `text-lg font-medium` (local `Panel` helper)
- Course colors: North=#10b981 (emerald), South=#f43f5e (rose), East=#3b82f6 (blue), West=#f59e0b (amber) — matches score input form tiles
- **Season Records** (`src/components/statistics/season-records.tsx`, logic in `src/lib/league-records.ts` → `computeLeagueRecords(points, minRounds)`): one row of 6 tiles on desktop (`grid-cols-2 sm:grid-cols-3 lg:grid-cols-6`, `gap-2`, each `rounded-2xl bg-muted/60`), each tile = label (xs muted) + value (`text-xl font-bold`) + holder link(s). Heading has an **All players →** link to `playersHref`. Records: Most Rounds · Most Wins · Best Win % · Lowest Average · Most Improved vs {last season} (last season's avg minus this season's, shown as `−1.4`; needs the minimum rounds in both seasons, on the selected course when one is chosen; says "No earlier season to compare" for the oldest season) · Most Sub-40 Rounds. Computed client-side from `trends`, so it follows the course filter. Win %, average and improvement need `MIN_GAMES_FOR_RANK` (10) rounds on All, half that (5) on a single course. Ties list up to 2 names then `+N more`
- **Course Breakdown**: plain table, rows sorted easiest→hardest by avg; columns Course (color dot) · Avg · Over rating · Best (green) · Rounds. `overRating` = avg of `score − course rating of the tee played`, computed in `getCourseBreakdowns` (on `CourseBreakdown`)
- **Score Distribution**: plain div bars (not Recharts), lowest bucket on top, green→red; bar width relative to the biggest bucket, count on the right.
- **Season History** (`score-trends-chart.tsx`, `ScoreTrendsChart`; props `data`, `players: ChartPlayer[]`, `title`, `playerHrefSuffix`). The plot itself is the local `Plot` component, rendered twice: inline and in full screen:
  - Smooth `type="monotone"` lines, `connectNulls`. One line per player (each player's avg per round day) + bold green League avg (#186732, width 3.5, on top) + dashed green linear trend
  - Player colours come from `PLAYER_COLORS` in `statistics-client.tsx`, handed out by season rounds played (regulars first) across the whole season, so a player keeps their colour across course filters
  - Player lines are faded (30% desktop / 40% mobile) until focused. Focus = hovered player, else the selected set; focused lines go full opacity and thicker, the rest drop to 12%, and the League avg fades (35%, thinner, no dots) and moves under the players. Hover only counts where `(hover: hover)` matches (`canHover`): on touch screens a tap fires mouseenter with no mouseleave, which used to leave one line stuck highlighted over the selection
  - Key chips under the chart use short names ("Nico P.", `shortName` from `league-records.ts`; full name kept if two players share one, full name on hover)
  - Each focused player also gets a dashed linear trend in their colour (`fitLine` least squares over round-day index, drawn from their first to last round day; `{slug}__trend` keys added to a copy of the rows in `Plot`)
  - The key's first chip is **League avg** (`LEAGUE_KEY`), selectable like a player: when it is focused the league line stays bold on top (and is labelled in full screen) even with players focused too; the toolbar above the chart only shows Trend
  - Select by clicking a name chip in the key under the chart or the line itself (each player has a transparent 14px "hit" line on top). Selected players get "View profile" links + Clear under the key
  - **Players** filter button (shadcn `Popover`): All / 10+ rounds / None shortcuts + a checkbox per player (shows/hides lines; hiding a player also deselects it); button shows `visible/total`
  - Custom tooltip: date, League avg, then the visible players who played that day sorted by score
  - Toolbar toggles (shared by the inline chart and full screen): **Key** (`Eye`/`EyeOff`, `showKey`) shows or hides the name chips under the chart; on touch screens only (`!canHover`) a round speech-bubble button (`MessageSquare`/`MessageSquareOff`, `showTooltip`) turns the score pop-up off, because a tap pins it over the lines. Both default on and look muted when off
  - Y domain from the data rounded to 5s (ticks every 5), Par reference line at 36; height `h-[300px] sm:h-[420px]`; `isMobile` via `resize` listener
  - **Full screen** (`Maximize2` button next to Players): a shadcn `Dialog` stretched to `100dvh × 100vw` (not the browser Fullscreen API, which iPhone Safari lacks). Shares hidden/selected state with the inline chart. Scores are written on each point (`LabelList`) of the focused lines only; with nobody focused the league average is labelled instead. More X-axis dates, the key scrolls (`max-h-28`), phones in portrait get a "turn sideways" hint; closed by the X button or Esc
- Season Averages by Year: cross-season `<YearlyAveragesChart />` (in `src/components/charts/`); one bar per known season regardless of `selectedCourse`; selected year solid `#186732`, others `#18673259`; values labeled via a custom `<LabelList content>` with the change from the previous season that has rounds above each value (`▼1.5` green = lower/better, `▲0.8` red, `±0.0` grey; none on the first season); tooltip `Avg X.X · N rounds · ▼1.5 vs 2024` (or "No rounds played" when null); Y domain `[floor(min)-4, ceil(max)+2]`; height `h-[220px] sm:h-[280px]`
- Top 5 tables: columns # · Player (name link + second line `● Course · date`) · Score (green). Season rows are filtered + sorted client-side from `trends`; All-time rows come from `getTopRoundsAllTime(5)` and link to the profile on the season the round was played (`?year=` dropped for the active season, via `useSeasons()`), date shown as `MMM D, YYYY`
- `ScoreTrendPoint` type includes `course` (client-side filtering), `slug` (profile links) and `result` (`W | L | T`, computed server-side in `getScoreTrends` with `computeWinLossTie` over the whole season)

## About Pages Design

- Routes: `/history`, `/course`, `/rules`, `/contact`
- Each page uses Dancing Script heading + green decorative divider (same pattern as Leaderboard/Statistics/Players)
- Page headings match nav labels: "The Players", "Our History", "The Course", "Our Rules", "Contact Us"
- No ISR needed (static pages)

## Course Page Design

- Route: `/course`
- Static page (no DB)
- Heading: "The Course" (Dancing Script + green decorative divider)
- Sections (top to bottom):
  1. Meadows Logo — centered `next/image`, `max-w-[200px] sm:max-w-[260px]`, `priority`; src `/course/Meadows%20Logo.png`
  2. Hero Carousel (`src/components/course/hero-carousel.tsx`) — client component; crossfade (`transition-opacity duration-1000`), auto-rotate 5s; images stacked `absolute inset-0` with `opacity-100`/`opacity-0`; container `h-[220px] sm:h-[360px] rounded-xl overflow-hidden`; dot navigation at bottom; images hardcoded in page as `HERO_IMAGES` array from `/course/hero/`
  3. Description — `max-w-2xl text-center text-muted-foreground`
  4. CTA Buttons — stacked mobile / inline sm+; "Course Website" (primary) → `https://themeadowsgolf.ca/meadows`; "Book a Tee Time" (outline) → tee-on.com URL
  5. "The Four Nines" — Dancing Script `text-3xl font-bold text-foreground` heading; `grid-cols-2 sm:grid-cols-4 gap-3`; display order: North, East, West, South; each card `rounded-xl border-2 p-4 text-center` with course color border; shows Par 36, White tee row (`bg-muted/40`), Blue tee row (`bg-blue-50`, `text-blue-600`); data from `COURSE_RATINGS`/`PAR` in `constants.ts`
  6. Course Layout — Dancing Script `text-3xl font-bold text-foreground` heading; `Map v4.png` in `mx-auto max-w-2xl rounded-xl border overflow-hidden`, `object-contain`; capped at max-w-2xl to prevent blurring on desktop
  7. Course Location — Dancing Script `text-3xl font-bold text-foreground` heading; Google Maps iframe, satellite view (`!5e1` in pb param), correct pin at The Meadows (coords: 45.3315279, -75.5654473; place ID `0x4cce0bcafc869d75:0x65d2dafaca658722`); `h-[300px] sm:h-[400px]`

## Rules Page Design

- Route: `/rules`
- Static page (no DB, no ISR)
- Heading: "Our Rules" (Dancing Script + green decorative divider)
- Intro paragraph: centered `max-w-2xl text-muted-foreground`, explains AGM process
- Rule data: `RULES_SECTIONS` array at top of file, each with `title` + `rules: { name, text }[]`
- 4 section Cards stacked in `max-w-3xl` container with `space-y-6`:
  1. **General Play** (4 rules): Eligible Course, Eligible Tees, Round Declaration, Conceded Putts
  2. **Relief & Drops** (7 rules): OB/White Stakes, Lost Ball (3-min search), Red Penalty Areas, Obstruction Relief (Trees), Embedded Ball in Fairway Divot, Casual Water, General Drop Disputes
  3. **Scoring & Rankings** (5 rules): Maximum Score (double par +1, excludes tournaments), Handicap Index formula, Match Results (W/L/T determination), Tournament Tie-Break (putting competition at North/West green), League Ranking (10-round minimum, ordered by handicap average)
  4. **Governance** (3 rules): AGM voting, Social Membership ($10 annual fee for full membership, social can compete/win but no AGM vote), Commissioner Authority
- Section titles: Dancing Script `text-2xl font-bold text-foreground` with `WebkitTextStroke: "0.6px currentColor"`
- Rules: `<ol className="list-none">` with `flex gap-2` list items; number (`sectionIdx+1.ruleIdx+1`) in `shrink-0 text-sm tabular-nums leading-relaxed` span (not bold) + content span; hierarchical numbering e.g. 1.1, 2.3
- Footer note: `rounded-lg border bg-muted/40 px-4 py-3` with bolded "Note:" about amendment process
- Imports: Card, CardHeader, CardTitle, CardContent from shadcn/ui

## Contact Page Design

- Route: `/contact`
- Static page (no DB, no ISR)
- Heading: "Contact Us" (Dancing Script + green decorative divider)
- Two sections below heading:
  1. **Join the League** — `max-w-3xl mx-auto`; 2-col grid on sm+ (stacked mobile)
     - Left: group photo (`/contact/group.jpg`) in `aspect-video rounded-xl overflow-hidden`, `next/image` with `fill object-cover`
     - Right: Dancing Script `text-3xl` heading "Join the league!" + body text with `mailto:` link to `ottawasuperleague.vip@gmail.com` (primary color, underlined) + bold "Follow us via the link below:" + Instagram SVG icon (`h-10 w-10`) linking to `https://www.instagram.com/ottawasuperleague/` (new tab)
     - Instagram icon: inline SVG with radialGradient (yellow→red→purple→blue), white camera outline
  2. **Commissioner's Memorial Hall** — `mt-16`; Dancing Script `text-3xl` centered heading
     - `COMMISSIONERS` array: Nico Paoletti (2025–Present), Kevin Slack (2024), Blair Watson (2019–2023)
     - 3-col grid on sm+ (`max-w-3xl mx-auto`, `gap-4`); cards match ChampionCard from `/history` (rounded-2xl, aspect-square image with hover zoom, name `text-lg font-semibold` + years below)
     - Images: `/contact/nico.JPG`, `/contact/kevin.jpg`, `/contact/blair.jpg`

## History Page Design

- Route: `/history`
- Champions come from the `champions` table via `getTournaments()` (`src/lib/champions.ts`), edited at `/admin/champions`; ISR, revalidated on every edit
- Winners up to 2026 use files in `/public/winners/` — keep them; later ones are uploaded through admin
- **Data Archive Links** (immediately below heading/divider): "Data Archive Links" muted caption + pill grid 2025–2019 in two rows (4 on top: 2025–2022, 3 on bottom: 2021–2019). `PAST_SEASONS` entries are all external `<a target="_blank">` to original Google resources (bordered pill with `ExternalLink` icon) — 2025 → `sites.google.com/view/ottawasuperleague/home`, 2024–2019 → their respective Google Sheets. The internal archive is reached via the year dropdown on `/leaderboard`, `/statistics`, `/players` — no Browse Archive pill on this page.
- One section per tournament, titled `{tournament} Champions`: Tour, M.Q. Invitational, O.S. Classic, then any others by name; O.S. Classic is a pairs event (`name` holds both players, e.g. "Ryan Woolcock & David Monk")
- Section heading: Dancing Script `text-3xl font-bold text-foreground` (no green divider under sections)
- `ChampionCard`: `rounded-2xl overflow-hidden`, square `aspect-square`, `next/image` with `fill object-cover object-top`; caption bar below with name (`text-sm font-semibold`) + year (`text-xs text-muted-foreground`); hover: `group-hover:scale-105` zoom + shadow lift
- Grid: `grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4`; `mt-5` between heading and grid
- First 2 cards in each section use `priority={true}` for LCP optimization
- Section spacing: `mt-14` between sections

## Players Directory Design

- Route: `/players`
- Data: `getPlayersWithStats()` returns id, name, slug, isSocial, photoUrl, gp, strokeAvg, hdcpAvg, bestRound, rank
- Sort: alphabetical (`a.name.localeCompare(b.name)`)
- Grid: 2-col mobile / 3-col sm / 4-col lg; `gap-3`
- `PlayerCard`: portrait profile tile (`h-full`, `shadow-md hover:shadow-lg`, `relative`)
  - Social badge: `absolute top-2.5 right-2.5 z-10`, gray pill (`rounded-full bg-muted text-gray-600 text-[11px]`); Commissioner badge: same position, filled gold `CommissionerBadge size="md"` when `slug === commissionerSlug` (the prop, not a hardcoded slug). C badge takes priority over Social.
  - Avatar: `h-20 w-20` rounded-full with a solid green ring (`ring-[3px] ring-primary ring-offset-[3px]`); profile photo or green initials (`text-xl font-bold`)
  - Name: `text-base font-semibold` centered below avatar
  - Stats strip (tinted `rounded-xl bg-muted/70` box): GP · Avg · Hdcp · Rank — plain uniform bold text, no color coding; unranked shows "—"
  - No rounds: "No rounds played" in muted text
  - `hrefSuffix` prop (default `""`) is appended to `/players/{slug}` so archive views link to `/players/{slug}?year=YYYY`
  - Titles badge: `absolute top-2.5 left-2.5` gold outline pill, no fill (`border-yellow-400 bg-transparent text-yellow-700`, `Trophy` icon + `×N`) so the filled Commissioner badge stands out when `titles > 0` (prop, default 0). The page passes counts from `getTitleCounts()` in `src/lib/champions.ts` (all seasons, same exact-name matching as profile titles)
- Page is dynamic (reads `searchParams.year`); not ISR
- **All seasons** (`?year=all`, from the dropdown's All option): `getPlayersAllSeasons()` in `stats.ts` — every player who has ever played, career GP/Avg/Hdcp over all rounds, Rank over all rounds with the same 10-round rule (via the shared `buildLeaderboard(where)` that `getLeaderboardData` also uses). A caption under the divider explains the view. Each card links to the player's All profile (`/players/{slug}?year=all`). Commissioner badge follows the active season; nav links ignore `all`

## Player Profile Design

- Server page (`/players/[slug]`) reads `searchParams.year` via `resolveSeasonParam`, fetches `getPlayerProfile(slug, scope)` + `getPlayerHistory(slug, scope)` + `getPlayerYearlyAverages(slug)` + `getPlayerTopRoundsAllTime(slug, 5)` (last two are NOT season-scoped — pull all years), then `getPlayerTitles(profile.name)` (all seasons), passes to `PlayerProfileClient`. Resolves `commissionerSlug` via `getCommissionerSlug(season)`. `backHref` = `/players` (live), `/players?year={season}` (archive) or `/players?year=all`.
- **All view** (`?year=all`, the dropdown's All option, like the `/players` directory): `scope` is `null`, and `getPlayerProfile` / `getPlayerHistory` then cover every season (rank = career rank from `buildLeaderboard(undefined)`, the same as the directory's All view; W/L/T per round is unchanged). `selectedYear` is `ALL_SEASONS`. The page is the normal profile over the whole career: header reads `Career rank #N · N rounds played over N seasons`, the chart is titled **Career History** (axis dates `MMM YY`), every Season Averages bar is highlighted, Top 5 shows one `All time` table (follows the course filter), Round History reads `— All seasons` with the year on dates. Commissioner badge follows the active season. There is no separate all-time stats card
- 404 only when `getPlayerProfile` returns `null` (slug missing entirely). Player exists but `gp === 0` for the selected year → render empty-state card, never 404.
- Page is dynamic — no `generateStaticParams`, no `revalidate`
- `PlayerProfileClient` is a `"use client"` component owning `selectedCourse`, `sortKey`, `sortDir` state; embeds `<YearDropdown allOption />` in the header row; props are `{ profile, history, yearlyAverages, allTimeTopRounds, titles, selectedYear, backHref?, commissionerSlug? }`
- Header row (flex): orange chevron back button → avatar → name+badges+rank (+ gold `N titles` when the player has any) → `<YearDropdown />` (right-aligned via `shrink-0` on a wrapper div)
- **Titles card** (`player-titles.tsx`, `PlayerTitles`): right under the header in both the empty-state and populated branches; renders nothing without titles. Gold card (`border-yellow-300 bg-yellow-50/60`), one row per tournament (`{tournament} Champion ×N`) with a year chip per win; pairs events add `with {partner}` (linked when the partner is a player). **All champions →** links to `/history`. Data from `getPlayerTitles(profile.name)` in `src/lib/champions.ts`: winners are matched by **exact player name** (case ignored), pairs split on `&` (`winnerNames`). A champion entered under a different spelling than the player's name won't show
- Back button: orange chevron (`border-2 border-orange-400`, `rounded-2xl`, `h-16 w-9`); uses `router.back()` with fallback to `backHref` prop
- Avatar: `h-16 w-16` rounded-full with `ring-2 ring-primary ring-offset-2`; shows `profile.photoUrl` via `<Image>` (`object-cover object-top`) when available, falls back to green initials
- Empty state (rendered when `profile.gp === 0`): dashed-border `Card` with muted background, "No rounds played in this season." headline + "Use the year selector above to view another season." subtext. Replaces season-scoped sections (course pills, summary cards, Season History chart, Course Breakdown, Score Distribution, Round History). The Season Averages by Year chart still renders below the empty-state card so historical context remains visible. Header always renders so the user can switch years.
- Course filter pills: `All | North | East | West | South` — same style as statistics page
- Summary cards (3-col mobile / 6-col desktop): Avg · Hdcp · Best (green) · Worst (red) · Win% · W-L-T — all recompute from `filteredHistory` when course is selected
- Section order: Season History chart → Course Breakdown + Score Distribution (`md:grid-cols-2`; Distribution spans both when a course is selected) → Season Averages by Year + Top 5 Best Rounds (one row from `md`, `md:flex-1` / `md:flex-[2]`, as on the statistics page) → Round History table. Page width `max-w-5xl`, same as `/statistics`
- Top 5 Best Rounds panel: two tables side by side (`sm:grid-cols-2`), `{year}` (+ ` · {Course}`, top 5 of `filteredHistory`) and `All time` (`getPlayerTopRoundsAllTime(slug, 5)`, ignores year and course). Same `TopRoundsTable` as the statistics page with `showPlayer={false}`: the course (colour dot) takes the player name's place and the second line is the date (`MMM D, YYYY` on All time)
- Round History table title reads `Round History — {selectedYear}` with optional ` · {Course}` suffix when a course pill is active.
- Season History chart (renamed from "Score History"; `PlayerHistoryChart`): per-course background lines (thin, `connectNulls`, color-coded) + bold main line + dashed linear regression trendline (same color as main line, `strokeDasharray="6 3"`, 50% opacity); `isMobile` responsive; chart height `h-[280px] sm:h-[350px]`; chart margin `{left: -8, right: 20, bottom: -8}`; YAxis `width={30}`; tick fontSize `isMobile ? 11 : 13`. Title reads "Season History" with `— {Course}` suffix when a course pill is active.
  - "All" selected: main key = `"Score"` (avg of day's rounds), color = `#186732`; all course lines at 40–55% opacity
  - Course selected: main key = course name, color = course color; other course lines at 15% opacity
- **Course Breakdown, Score Distribution, Season Averages by Year and Top 5 Best Rounds use the same components as the statistics page**, from `src/components/statistics/stat-panels.tsx` (`Panel`, `CourseBreakdownTable`, `ScoreDistributionBars`, `TopRoundsTable`, `COURSE_COLORS`, `formatDate`). Change them there so both pages stay identical. Course Breakdown (All only) is computed client-side from `history`, with over rating from `COURSE_RATINGS` for the tee played
- Score Distribution: `ScoreDistributionBars` over `filteredHistory` scores; title gets ` · {Course}` when a course is selected
- Season Averages by Year: same `<YearlyAveragesChart />` component used on the statistics page, fed `getPlayerYearlyAverages(slug)`. Renders one bar per known season (2023–2026) with the player's per-year avg score; selected year highlighted in `#186732`, others muted (`selectedYear={null}` highlights all, for the All view). Renders in BOTH the empty-state and populated branches so a player who skipped the current season still shows their historical averages.
- Section card titles: `text-lg font-medium`
- Round History: sortable by any column (click header to sort, again to reverse; active column shows ↑/↓); columns: Date · Course (color-coded) · Tee · Score · Result; no Hdcp column

## Homepage Design

- Hero: `/home/hero.webp` (WebP of the left three quarters of `Landscape.png`, 1519x927) via `next/image` `fill priority sizes="100vw" object-cover`, focus lowered on wide screens (`lg:object-[center_62%] 2xl:object-[center_70%]`) so the water shows, under a `bg-white/70` overlay plus a bottom gradient into `bg-background` (`h-20 sm:h-28`) so the photo fades into the page; padding `pt-6 pb-10 sm:pt-9 sm:pb-14`; all hero children are `relative` to sit above the overlay
- Hero content, centered: `logo-trimmed.png` (`logo-full.png` with its blank margin cut off, 780x519; `max-w-[265px] sm:max-w-[327px]`) → season status pill (`bg-white/90 shadow-soft`, from `getSeasonState()` + `getLeagueSummary(activeSeason).totalRounds`: "2026 season · N rounds played" / "is open" / "complete") → CTA buttons: "Input Score" (default `Button`, solid `primary` like the nav pills) + "Book a Tee Time" (outline `border-primary/80`, tee-on.com, new tab; goes full `primary` on hover), stacked full-width on mobile, inline on sm+
- Quick links: 4 green tiles in a softer brand green (`rounded-2xl bg-primary/80 shadow-soft`, hover `bg-primary`) — Leaderboard, Statistics, Players, History — 2×2 on mobile (icon left, label + subtitle), one row of 4 on sm+ (icon on top); icon in a `bg-white/15` square that turns white on hover
- Sponsors: "Proudly Sponsored By" Dancing Script heading + green decorative divider + 6 sponsor logo tiles (2-col mobile / 3-col sm, `gap-3/4`); images from `/public/sponsors/`; `max-h-20/24` object-contain
- No leaderboard on homepage — leaderboard lives at `/leaderboard`
- Nav: Home · Leaderboard · Statistics · About Us ▼ (dropdown → The Players · Our History · The Course · Our Rules · Contact Us) + "Input Score" green pill on right
- Desktop nav: all items right-aligned; Home · Leaderboard · Statistics · About Us sit together in a grey pill bar (`rounded-full bg-muted p-1`), the current page as a solid green pill; Input Score is a `rounded-full bg-primary shadow-primary` pill; Admin shield icon after pill
- Mobile nav: Input Score pill visible in header bar; hamburger opens sheet with Home · Leaderboard · Statistics · About Us ▼ (collapsible, chevron, indented sub-links) · Input Score pill (mx-4 rounded-full); all nav items use mx-4 for side whitespace; Admin pinned to bottom with mt-auto border-t
- **Year-aware nav links**: `header.tsx` reads `?year=` via `useSearchParams`; Leaderboard, Statistics, and The Players links get `?year=YYYY` appended when an archived year is active, so the selected season persists when switching between those pages. Home, Input Score, About Us sub-links (except The Players), and Admin never carry the year param.
- Rank medal colors: #1 gold (`text-yellow-500`), #2 silver (`text-slate-400`), #3 bronze (`text-amber-600`)
- Leaderboard table: white `rounded-card shadow-card` card, solid green header (Hdcp header darker `#114d25`), no zebra striping; Best/Worst as tinted chips (green-100/red-100), W/L/T color-coded (wins=green-700, losses=red-600, ties=muted), Win% column: bold color-coded number + `h-1.5 w-14` bar (colors from `winPctTextClass`/`winPctBarClass`); rank column uses filled medals for top 3 (`medalClass`: gold/silver/bronze), plain muted number for 4+, `—` for unranked; unranked rows `opacity-80`; separator row "UNRANKED — 10 ROUNDS REQUIRED" between ranked and unranked sections; **Hdcp is the highlighted column** (tinted cell + light green pill `bg-primary/15 text-primary`, since rank follows it); Stroke Avg bold, no pill
- Mobile cards: `px-4 py-3.5` padding, `gap-2` between cards, `Card py-0` + `hover:shadow-card-hover`; top row: 34px rank circle (filled medals for top 3) · name (wraps) · Social badge inline · right-aligned muted `Avg X` + handicap in a light green pill with `hdcp` suffix; stat row (`text-[13px]`): left=GP · Best {green number} · Worst {red number}, right=W-L-T (gray) · Win% (color-coded ≥60% green, ≥30% orange, <30% red)

## Leaderboard Page Design

- Route: `/leaderboard` (live) and `/leaderboard?year=YYYY` (archive — same page)
- Heading: "Leaderboard" in Dancing Script font (`style={{ fontFamily: "var(--font-dancing-script)" }}`); inside a `relative` wrapper with `<YearDropdown />` absolutely positioned right
- Decorative divider below heading: 3-part flex row — gradient line (transparent→primary/60) · solid pill (`h-1 w-12 rounded-full bg-primary`) · gradient line (primary/60→transparent) — same pattern reused on Statistics and Players pages
- Desktop: `LeaderboardTable`; Mobile: `LeaderboardCard` list. Both accept `playerHrefSuffix` from the page so player links carry the active `?year=` when archived.
- Page is dynamic (reads `searchParams.year`); not ISR
- Footer hints (below table/cards): muted text with User icon → "Click a player name to view their individual statistics"; pill link → `/statistics` (or `/statistics?year=YYYY`) "View full league statistics" + "Our History" pill → `/history`

## Footer

- `border-t bg-white`, centered copyright text `text-sm text-muted-foreground`; copyright year: 2019
