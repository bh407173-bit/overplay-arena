# Game Hub (added module)

This release adds a DmPlay-style game hub to OverPlay Arena. The catalogue is a snapshot
taken from the dmplay20.com game library, with the lottery section removed.

## What is inside

- `hub-games.json` — 2,882 entries: 1,970 Slots, 641 Live Casino, 161 Mini Games,
  75 Table Games, 30 Fish Games and 5 Sports providers. Each entry stores name, provider,
  category, game code and cover image URL.
- `hub.sql` — two small tables (`hub_games`, `hub_settings`). They store overrides only:
  enabled/disabled, featured, position, custom title, custom category and play counts.
  Defaults come from `hub-games.json`, so no bulk import is needed.
- `hub.cjs` — API routes.
  - Player surface: `GET /api/hub`, `POST /api/hub/play`
  - Admin surface: `GET /api/hub-admin`, `POST /api/hub-admin/game`,
    `POST /api/hub-admin/bulk`, `POST /api/hub-admin/settings`, `POST /api/hub-admin/reset`
- `public/hub.html`, `public/hub.css`, `public/hub.js` — the public hub page at `/hub`.
- `public/hub-admin.html`, `public/hub-admin.css`, `public/hub-admin.js` — owner control
  panel at `/hub-admin` on the admin service.

## Running it

1. Run `npm ci` in `website/` (or install dependencies) as usual.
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

## Provider note

The hub ships the catalogue, artwork links, categories, search, provider filters and the
game sheet. Actually launching a title needs the provider's own account and launch API
(for example JILI, PG, MG, EVO, CQ9, JDB, BGAMING, Turbo, NG, G9, Spribe, TB_Chess and the
table/sports providers). The play button calls `POST /api/hub/play` and returns the
provider message until you connect that provider account inside your own service.
`hub.cjs` is the single place where a provider launch URL can be added.

## Images

Cover images point at the provider logo URLs that came with the catalogue
(`https://ossimg.dmplayimage.com/...`). The player CSP already allows `https:` images.
To self-host instead, download the images you want and replace the `image` field in
`hub-games.json` with a local path such as `/hub-art/<file>.png`.

## Flight Multiplier

The existing fair flight simulator and its published economy rules remain in effect. Only recorded rounds appear in the results ribbon. See README.md for the timing and settlement rules.
