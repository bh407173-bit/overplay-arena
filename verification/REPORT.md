# OverPlay Arena verification · 13 December 2026

Tested locally using a fresh PostgreSQL 18 test database, separate Node services, randomized accounts and Chromium. Additional screenshot and multi-session checks used the development PGlite service. No production user records, cookies or passwords are in this report.

## Results

- All 33 templates passed guest preview, authenticated start, a legal move, replay or recovery checks and mobile interaction. The browser tests exercise representative moves. They do not enumerate every possible game or end state.
- Flight Multiplier passed 200 generated timing cases, early collect rejection, duplicate and simultaneous requests, launch and deadline boundaries, seed disclosure after completion, live collection and refresh during countdown. Practice points were debited once. Store and ledger totals agreed after a PostgreSQL restart.
- Account tests passed registration, duplicate registration, wrong password, logout, password rotation, staff permissions, session revocation and suspension. Attempts to transfer or deduct scores and to edit individual game results were rejected. Demo access, replay, overdraft, reset and early collection checks passed.
- Browser checks passed lobby search, studio filtering, sidebar collapse, avatar and favourite API changes, mobile game previews, timed flight collection, a memory turn on a second browser session, reconnection, history, simulated dealer playback, card reveal and expanded table mode. The final dealer framing and larger card layouts were rechecked on all six widths.
- Cricket tests passed scheduling, toss, targets, multipliers, stale slips, simultaneous picks, Stop All, resumption, next-ball locking, corrected scores, separate settlements on 8+ and 12+ targets, refunds, commentary and audit history.
- Admin checks included owner and restricted staff login, staff creation, password change, user lookup, account activity, charts, session records, cricket management and catalogue editor display. The API and PostgreSQL connection are checked by /health. The dashboard defines active sessions as those seen within five minutes.
- Layout checks covered 360, 390, 430, 768, 1024 and 1440 CSS pixels in Chromium, including 198 game preview width checks. Selected screenshots were reviewed and the mobile navigation, hero cropping, card sizes and recorded dealer framing were adjusted.
- The JavaScript build check passed. npm audit --omit=dev returned zero known vulnerabilities at test time. No independent penetration test, long-duration load test, physical iPhone/Android or Safari run was performed.

## Boundaries

Practice only. There are no payment or transfer routes that move value. Historical adjustments remain visible. Free starter and refill amounts are system credits. Password recovery is staff-assisted. Email verification and external sports data are not configured. Recorded dealer footage was inherited from the project with Pexels attribution in the README. The video is prerecorded and the cards and state labels are animated independently. The classic card table expands within the browser window.

Active sessions, recent rounds and log views are bounded or paginated in the UI. The directory still loads the staff-visible account list before pagination. Rate limits and demo sessions are process-local. Multi-replica hosting would require a shared limiter and temporary store. No managed production backup, data restoration, comprehensive performance benchmark, external identity provider or email delivery was tested. Production data was not used for QA. See DEPLOYMENT_REPORT.md for backup and restore steps.

## Per-game checks

The following list is generated from the successful integration run. Each listed game was also exercised in the browser.

- k3
- 5d
- flight
- spin
- trx
- fishing
- rummy
- ludo
- mines
- plinko
- snakes
- chess
- rps
- cricket
- super-over
- penalty
- fruit
- memory
- puzzle
- wheel
- aviator-spribe
- teen-patti
- limbo
- chicken-road-2
- vortex
- dragon-tiger
- blackjack
- slots
- coinflip
- tower
- patti-duel
- open-cards
- andar-bahar

## Files changed relative to e61a6de

- .env.example
- DEPLOYMENT_REPORT.md
- README.md
- flight.cjs
- games.cjs
- pack.cjs
- package.json
- public/admin.html
- public/admin.js
- public/art/studio.webp
- public/desk.css
- public/pack.js
- public/player.html
- public/player.js
- public/premium.css
- public/studio.js
- render.yaml
- schema.sql
- server.cjs
- test/browser.cjs
- test/cricket.cjs
- test/integration.cjs
- test/smoke.cjs
- test/timing.cjs
- test/visual.cjs
- verification/REPORT.md
