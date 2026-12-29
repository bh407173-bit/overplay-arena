# Game Hub practice catalogue

This release adds a DmPlay-style game hub to OverPlay Arena. The catalogue is a snapshot
taken from the dmplay20.com game library, with the lottery section removed.

## What is inside

- `hub-games.json` — 2,882 entries: 1,970 Slots, 641 Live Casino, 161 Mini Games,
  75 Table Games, 30 Fish Games and 5 Sports providers. Each entry stores name, provider,
  category, game code and cover image URL.
- `hub.sql` — two small tables (`hub_games`, `hub_settings`). They store overrides only:
  enabled/disabled, featured, position, custom title, custom category and opening counts.
  Defaults come from `hub-games.json`, so no bulk import is needed.
- `hub.cjs` — API routes.
  - Player surface: `GET /api/hub`, `POST /api/hub/play`, `POST /api/hub/move`
  - Admin surface: `GET /api/hub-admin`, `POST /api/hub-admin/game`,
    `POST /api/hub-admin/bulk`, `POST /api/hub-admin/settings`, `POST /api/hub-admin/reset`
- `public/hub.css`, `public/hub.js` — the shared lobby component at `/` and `/#hub`. The `/hub` link redirects to the expanded catalogue.
- `public/hub-admin.html`, `public/hub-admin.css`, `public/hub-admin.js` — owner control
  panel at `/hub-admin` on the admin service.

## Running it

1. Run `npm ci` in the repository root.
2. Start both services the same way you already do (`SURFACE=player` and `SURFACE=admin`).
   Startup runs `schema.sql` then `hub.sql`, both idempotent.
3. Open `https://<player-service>/hub` for the hub.
4. Open `https://<admin-service>/hub-admin`, sign in with an admin or game-management
   account and use the panel.

No existing table, account, balance or game is changed.

## Admin panel controls

- Per game: enable/disable, mark featured (shows the HOT badge in the hub), change the
  display order, rename the title, move it to another category, reset it to defaults.
- Bulk actions on the current filter (category and/or provider): enable all, disable all,
  feature all, unfeature all, reset all overrides.
- Hub settings: brand name, headline, subheading, announcement strip, accent colour and
  a switch for the Sports category.

## Practice and provider access

The shipped catalogue contains metadata only. It does not include game executables or an authorized provider launch service. Cards explicitly show the OverPlay practice game they open. Multiple listings point to each of the 31 practice experiences. These are alternatives and can have completely different rules from the named catalogue titles. The practice selector filters by the actual game. All other OverPlay games are still under Originals.

- 28 targets open native OverPlay games. Their existing server-side game states and virtual PTS rules apply. Opening a card never debits a player. Guest progress is temporary.
- Gem Circuit, Number Constellation and High or Low are new free games. They never read or change an account balance. Their independent server draws use Node crypto.randomInt. The listing selects a theme and target, never the random results. Sessions are ephemeral, bounded to 5,000 per process, and expire after 30 minutes or a restart. Use a single player instance for these sessions or add shared session storage before scaling horizontally.
- In hub-practice.cjs, the practice mapping uses the original name and category. Admin changes to listing labels cannot change the engine. Visibility and native availability are rechecked by the server. Opens count successful launch requests, including restarts, rather than completed games.
- The standard npm test suite includes test/hub.cjs and uses disposable data. No new database migration is required.
- Official launches require a provider or aggregator agreement, approved titles and territories, official IDs, integration docs and secure server-side credentials. No licensed provider integration or artwork rights are implied by catalogue inclusion.

## Images

Cover images point at the provider logo URLs that came with the catalogue
(`https://ossimg.dmplayimage.com/...`). The player CSP already allows `https:` images.
To self-host instead, download the images you want and replace the `image` field in
`hub-games.json` with a local path such as `/hub-art/<file>.png`.

## Flight Multiplier

The existing fair flight simulator and its published economy rules remain in effect. Only recorded rounds appear in the results ribbon. See README.md for the timing and settlement rules.
