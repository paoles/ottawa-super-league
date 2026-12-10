# Ottawa Super League - TODO

## Next Up
- [ ] Deploy to Vercel + Turso cloud
- [ ] Configure production env vars (database URL, admin hash, session secret)
- [ ] Set up DNS for OttawaSuperLeague.VIP

## Backlog
- [ ] Schedule / upcoming rounds page
- [ ] Head-to-head player comparison tool
- [ ] Rate limiting on admin login
- [ ] Mobile PWA support (offline, install prompt)
- [ ] Dark mode toggle
- [ ] Push notifications for new scores

## Done
- [x] Season management: `/admin/season` ends, reopens and starts seasons (roster + commissioner); seasons stored in DB
- [x] Per-player `is_active` flag: admin toggle on `/admin/players`, filters Input Score dropdown, keeps archive intact; public `/api/players` POST lets anyone add a new player (defaults Social + Active) from step 3 of the score form
- [x] Homepage hero: Landscape.png background image with white/70 overlay behind OSL logo
- [x] Player profile redesign: course filter pills, color-coded stats, course breakdown tiles, score distribution, sortable round history, back button, score history trendline
- [x] Score Trends chart: responsive (mobile = league avg only, desktop = individual lines + league avg)
- [x] Core app: leaderboard, score input, statistics, player profiles
- [x] Database schema + seed data (Summer Tour 2025)
- [x] Admin auth (bcrypt + HMAC session cookie)
- [x] Admin dashboard, player CRUD, score management
- [x] Route groups (public vs admin layouts)
- [x] CSV export API
- [x] Production build passing
- [x] Players directory redesign: portrait profile tiles, alphabetical sort, Social badge top-right, stats strip (GP/Avg/Hdcp/Rank)
- [x] Player profile photos: 12/16 players have photos in /public/players/; URLs in DB via seed + admin form
- [x] Player profile page: avatar shows photo (next/image, object-cover object-top) with initials fallback
- [x] About Us dropdown + placeholder pages (History, Course, Rules, Contact Us) with Dancing Script heading + divider
- [x] Mobile sidebar: collapsible About Us accordion, Input Score pill with mx-4 whitespace, Admin pinned to bottom
- [x] Mobile leaderboard cards redesigned (two-row, Best/Worst/Win% color-coded, Hdcp on top row, Social badge inline)
