# OverPlay Arena release review

## What changed

The earlier lobby repeated the studio filter, some board covers shared or missed a sprite cell, and the featured area reloaded the catalogue and full fixture data on socket connection. The new lobby uses one studio selector, a separate category rail, an original aircraft banner, nine targeted covers, two sizes of artwork and a smaller featured score response. A later screenshot check caught titles obscured by cropped artwork. The labels and gradients now stack above each image. Restoring the full games list on browser Back needed a real layout height before applying the old scroll offset.

Player profiles lacked a private way to activate accounts and recover access. The release adds single-use invitations, recovery codes, sign-in history and revocation of other devices. Saved completed rounds have player-only JSON exports with a SHA-256 digest. Rules include a sound level control. Selected card, number, board and arcade surfaces have new lighting or motion. The project keeps all 40 engines and existing dealer footage. This is not a new engine or a new HD environment for every title.

The cricket desk gains a numbered over planner, bulk creation, exact runs and single-over fours, sixes, wickets and dots. Review entries, limits and returns before confirming. Staff cannot use the desk to set individual random outcomes. Staff-scored practice relies on the scorer's accuracy. Provider data never settles practice points.

## Visual evidence

| Surface | Captures |
| --- | --- |
| Lobby | [Before and after](before-after.webp) · [390px](home-390.webp) · [1440px](home-1440.webp) |
| Cricket | [Fixtures](cricket-lobby-390.webp) · [Match and tracker](match-390.webp) · [Entry review](pick-390.webp) |
| Admin | [Mobile](admin-dashboard-390.webp) · [Desktop](admin-dashboard-1440.webp) · [Cricket desk](admin-390.webp) · [Over planner](builder-390.webp) |

The before image is the previous deployed player site. New captures are from local Chromium using disposable accounts and simulated fixtures. Public desktop and mobile pages on the reference were viewed when they rendered. The compact sports navigation, short rows, competition filters and paired score cells informed the information hierarchy. OverPlay keeps its own graphics, dark lobby, score labels and virtual points. The reference intermittently returned an empty shell. Protected and unavailable games, private tools and every possible match were outside the comparison. There is no claim of visual parity. No reference assets or third-party page source are distributed here.

## Verification evidence and scope

- Local PostgreSQL 17 with separate disposable databases. A complete integration run verified 40 templates, player/admin access, invalid passwords, media permissions, point ledger reconciliation and persistence after restart. Each game also reached a result through a Chromium play-through at 390px. A single successful path per game does not exhaust all states.
- During development, 59 surfaces including 40 preview rooms and 11 admin tabs were checked for document width in Chromium at 320, 360, 390, 430, 768, 1024, 1440 and 1920px. All 472 checks passed. Later portrait and landscape checks verified 40 preview rooms at 360×640 and 844×390 with search, filtering and Back restoration.
- Additional browser checks passed for invitation activation, single-use recovery, invalid old password, revoking sessions, login history, volume preference, export checksum and receipt isolation. A browser run under concurrent load hit a 13-second timeout on the admin sign-in transition. The isolated rerun is recorded in the separate test logs.
- Cricket browser checks covered pause, resume, duplicate clicks, switches, first-extra locks, no-balls, exact and threshold runs, dot balls, boundaries, wickets, zero-run overs, private totals and resulting points. The independent authorized-feed adapter was tested with controlled fixtures, including invalid results, disconnection, delayed status, search, escaping and retry at 320px. There was no provider credential to test a genuine score.
- A private archive from a local database was checked with pg_restore, verified by SHA-256 and restored into a separate database. Both had two accounts, 2,000 aggregate PTS, two ledger rows, 40 game templates and zero gameplay rounds at the time of the restore. This exercise did not back up or restore production.
- npm audit --omit=dev reported zero known vulnerabilities in the production dependency tree during this review. This is a dependency and source review, not independent penetration testing. Checks covered role guards, foreign origins, invalidated or reused codes, duplicate actions, server-side outcome validation, unsafe text and cross-account records. The production server requires PostgreSQL, uses secure HttpOnly cookies, bcrypt, hashed codes, input validation, parameterized SQL, CSP, frame denial and strict transport headers. Rate limits and guest sessions are process-local.

## Performance

Local Lighthouse 12.8.2 mobile emulation, headless Chromium on a shared CPU. These are lab results. The first row is the redesigned page before the delivery optimization. The last row is the final measurement.

| Pass | Performance | Accessibility | Best practices | LCP | CLS | Total blocking time | Transfer |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Before delivery changes | 45 | 100 | 100 | 9.6 s | 0.024 | 1560 ms | 1482 KiB |
| First compressed version | 73 | 96 | 100 | 4.1 s | 0 | 550 ms | 500 KiB |
| Final | 62 | 100 | 100 | 4.1 s | 0 | 1240 ms | 503 KiB |

The performance and LCP targets are unmet. Remaining work includes reducing style and layout cost, isolating the critical lobby path and collecting real-device interaction metrics. No field INP, physical Android/iOS results, sustained 60 FPS measurement or full cross-browser certification is available. Initial Render requests encountered a sleeping service and a transient 503. The host recovered. Free-plan wake time is separate from the local timing.

## Files and operations

- Player and rendering changes are in public/player.*, public/play.*, public/boot.js, public/member.js, public/sport.js, public/studio.js, public/ground.js, public/premium.css, public/picks.* and public/art/.
- Staff changes are in public/admin.*, public/staff.js, public/desk.css and public/overs.*.
- Server, migration, feed and recovery changes are in server.cjs, cricket.cjs, feed.cjs, schema.sql, scripts/backup.cjs, .env.example and package.json.
- Test additions are in test/feed.cjs, test/provider-view.cjs, test/upgrade-web.cjs, test/overs.cjs, test/picks.cjs and test/release-view.cjs.
- [Setup, migrations, backups and Render](../../README.md). No payments, withdrawals, redemption, purchased points or player-to-player transfers are provided.
